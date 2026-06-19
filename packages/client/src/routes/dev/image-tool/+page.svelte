<script>
  import { dev } from '$app/environment'

  let uploadedImage = $state(null)
  let uploadedUrl = $state(null)
  let analysis = $state(null)
  let analyzing = $state(false)
  let preparing = $state(false)
  let resultUrl = $state(null)
  let levels = $state(8)

  let imgEl = $state(null)
  let imgNatural = $state({ w: 0, h: 0 })
  let imgDisplay = $state({ w: 0, h: 0 })

  let sel = $state(null)
  let isSelecting = $state(false)
  let selAnchor = $state(null)

  let selMode = $state('rect')
  let brushCanvas = $state(null)
  let brushCtx = $state(null)
  let isBrushing = $state(false)
  let brushLastX = $state(null)
  let brushLastY = $state(null)
  let brushSize = $state(20)
  let hasBrushStrokes = $state(false)

  let selectedColors = $state(new Set())
  let primaryColor = $state(null)
  let tolerance = $state(30)
  let posterize = $state(8)
  let median = $state(5)
  let minArea = $state(50)

  let refineMode = $state('restore')
  let refineSize = $state(20)
  let refineCanvas = $state(null)
  let refineCtx = $state(null)
  let hasRefineStrokes = $state(false)
  let isRefining = $state(false)
  let refining = $state(false)

  let packList = $state([])
  let showNewPack = $state(false)
  let newPackName = $state('')
  let packId = $state('core-90s')
  let jsonConfig = $state({ imageId: '', character: '', bodyPart: '', difficulty: 'medium', hint: '' })
  let savedOk = $state(null)
  let saving = $state(false)

  async function loadPacks() {
    try {
      const res = await fetch('/api/packs')
      if (res.ok) {
        packList = (await res.json()).map(p => p.packId).sort()
        if (packList.length > 0 && packList.includes('core-90s')) packId = 'core-90s'
      }
    } catch {}
  }
  $effect(() => { loadPacks() })

  function resetJsonConfig() {
    const target = primaryColor ?? [...selectedColors][0]
    const id = target ? 'card_' + target.toLowerCase() : 'new_card'
    jsonConfig = { imageId: id, character: '', bodyPart: '', difficulty: 'medium', hint: '' }
  }

  const slug = s => (s || '').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '')

  function getJsonOutput() {
    const hexes = [...selectedColors]
    if (hexes.length === 0) return '// Select colors first'
    const target = primaryColor ?? hexes[0]
    const id = slug(jsonConfig.imageId || '')
    const char = slug(jsonConfig.character || '')
    const part = slug(jsonConfig.bodyPart || '')
    const fileName = [id, char, part].filter(Boolean).join('-') + '.avif'
    const entry = {
      imageId: jsonConfig.imageId || 'new_card',
      character: jsonConfig.character || '',
      bodyPart: jsonConfig.bodyPart || '',
      imageFile: fileName || 'card.avif',
      targetColorHex: '#' + target,
      difficulty: jsonConfig.difficulty || 'medium',
      hint: jsonConfig.hint || ''
    }
    if (hexes.length > 1) {
      entry.otherColors = hexes.filter(h => h !== target).map(h => '#' + h)
    }
    return JSON.stringify(entry, null, 2)
  }

  function copyJson() {
    navigator.clipboard.writeText(getJsonOutput())
  }

  function refineDown(e) {
    isRefining = true
    hasRefineStrokes = true
    const r = refineCanvas.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    refineCtx.fillStyle = refineMode === 'restore' ? '#000' : '#fff'
    refineCtx.beginPath()
    refineCtx.arc(x, y, refineSize / 2, 0, Math.PI * 2)
    refineCtx.fill()
    refineCtx._lastX = x
    refineCtx._lastY = y
  }

  function refineMove(e) {
    if (!isRefining || !refineCtx) return
    const r = refineCanvas.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    refineCtx.fillStyle = refineMode === 'restore' ? '#000' : '#fff'
    refineCtx.lineWidth = refineSize
    refineCtx.lineCap = 'round'
    refineCtx.beginPath()
    refineCtx.moveTo(refineCtx._lastX ?? x, refineCtx._lastY ?? y)
    refineCtx.lineTo(x, y)
    refineCtx.stroke()
    refineCtx._lastX = x
    refineCtx._lastY = y
  }

  function refineUp() {
    isRefining = false
  }

  function clearRefineCanvas() {
    if (!refineCanvas || !refineCtx) return
    refineCtx.clearRect(0, 0, refineCanvas.width, refineCanvas.height)
    hasRefineStrokes = false
  }

  function syncRefineCanvasSize() {
    if (!refineCanvas) return
    const imgEl = document.querySelector('.result-preview img')
    if (!imgEl) return
    const r = imgEl.getBoundingClientRect()
    const w = Math.round(r.width)
    const h = Math.round(r.height)
    if (w > 0 && h > 0 && (refineCanvas.width !== w || refineCanvas.height !== h)) {
      const tmp = hasRefineStrokes ? refineCanvas.toDataURL() : null
      refineCanvas.width = w
      refineCanvas.height = h
      if (tmp) {
        const img = new Image()
        img.onload = () => { refineCtx.drawImage(img, 0, 0) }
        img.src = tmp
      }
    }
  }

  async function runRefine() {
    if (!uploadedImage || !hasRefineStrokes || !refineCanvas) return
    refining = true
    const fd = new FormData()
    fd.set('image', uploadedImage)
    fd.set('hex', [...selectedColors].join(','))
    fd.set('tolerance', tolerance)
    fd.set('posterize', posterize)
    fd.set('median', median)
    fd.set('minArea', minArea)
    if (resultUrl) {
      const currentBlob = await fetch(resultUrl).then(r => r.blob())
      fd.set('currentResult', currentBlob, 'current.avif')
    }
    const maskBlob = await new Promise(resolve => refineCanvas.toBlob(resolve, 'image/png'))
    fd.set('maskEdits', maskBlob, 'edits.png')
    try {
      const res = await fetch('/dev/image-tool/refine', { method: 'POST', body: fd })
      if (!res.ok) throw new Error('Refine failed')
      const blob = await res.blob()
      URL.revokeObjectURL(resultUrl)
      resultUrl = URL.createObjectURL(blob)
      clearRefineCanvas()
    } catch (e) {
      alert('Error: ' + e.message)
    } finally {
      refining = false
    }
  }

  function downloadJson() {
    const text = getJsonOutput()
    const blob = new Blob([text], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = (jsonConfig.imageId || 'card') + '.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function savePack() {
    if (!resultUrl || !packId) return
    saving = true
    savedOk = null
    const fd = new FormData()
    const blob = await fetch(resultUrl).then(r => r.blob())
    fd.set('image', blob, (jsonConfig.imageId || 'card') + '.avif')
    fd.set('packId', packId)
    fd.set('entry', getJsonOutput())
    try {
      const res = await fetch('/dev/image-tool/save', { method: 'POST', body: fd })
      if (!res.ok) throw new Error('Save failed')
      savedOk = await res.json()
    } catch (e) {
      savedOk = { error: e.message }
    } finally {
      saving = false
    }
  }

  $effect(() => {
    if (refineCanvas) {
      refineCtx = refineCanvas.getContext('2d')
    }
  })

  $effect(() => {
    if (brushCanvas) {
      brushCtx = brushCanvas.getContext('2d')
      syncBrushCanvasSize()
    }
  })

  function syncBrushCanvasSize() {
    if (!brushCanvas) return
    const w = Math.round(imgDisplay.w)
    const h = Math.round(imgDisplay.h)
    if (w > 0 && h > 0 && (brushCanvas.width !== w || brushCanvas.height !== h)) {
      const tmp = hasBrushStrokes ? brushCanvas.toDataURL() : null
      brushCanvas.width = w
      brushCanvas.height = h
      if (tmp) {
        const img = new Image()
        img.onload = () => { brushCtx.drawImage(img, 0, 0) }
        img.src = tmp
      }
    }
  }

  function handleUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    uploadedImage = file
    uploadedUrl = URL.createObjectURL(file)
    analysis = null
    resultUrl = null
    sel = null
    selectedColors = new Set()
    hasBrushStrokes = false
  }

  function onImgLoad(e) {
    imgNatural = { w: e.target.naturalWidth, h: e.target.naturalHeight }
    updateDisplaySize()
    syncBrushCanvasSize()
  }

  function updateDisplaySize() {
    if (imgEl) {
      const r = imgEl.getBoundingClientRect()
      imgDisplay = { w: r.width, h: r.height }
    }
  }

  function displayToNatural(dx, dy) {
    return {
      x: Math.round(dx * (imgNatural.w / imgDisplay.w)),
      y: Math.round(dy * (imgNatural.h / imgDisplay.h))
    }
  }

  function selMouseDown(e) {
    const r = imgEl.getBoundingClientRect()
    isSelecting = true
    selAnchor = { dx: e.clientX - r.left, dy: e.clientY - r.top }
    sel = null
  }

  function selMouseMove(e) {
    if (!isSelecting || !selAnchor) return
    const r = imgEl.getBoundingClientRect()
    const cx = e.clientX - r.left
    const cy = e.clientY - r.top
    const dx = Math.min(selAnchor.dx, cx)
    const dy = Math.min(selAnchor.dy, cy)
    const dw = Math.abs(cx - selAnchor.dx)
    const dh = Math.abs(cy - selAnchor.dy)
    sel = { dx, dy, dw, dh }
  }

  function selMouseUp() {
    isSelecting = false
    if (sel && (sel.dw < 5 || sel.dh < 5)) {
      sel = null
    }
  }

  function clearSel() {
    sel = null
  }

  function brushDown(e) {
    isBrushing = true
    hasBrushStrokes = true
    const r = brushCanvas.getBoundingClientRect()
    brushLastX = e.clientX - r.left
    brushLastY = e.clientY - r.top
    brushCtx.fillStyle = '#fff'
    brushCtx.beginPath()
    brushCtx.arc(brushLastX, brushLastY, brushSize / 2, 0, Math.PI * 2)
    brushCtx.fill()
  }

  function brushMove(e) {
    if (!isBrushing || !brushCtx || !brushCanvas) return
    const r = brushCanvas.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    brushCtx.fillStyle = '#fff'
    brushCtx.lineWidth = brushSize
    brushCtx.lineCap = 'round'
    brushCtx.beginPath()
    brushCtx.moveTo(brushLastX, brushLastY)
    brushCtx.lineTo(x, y)
    brushCtx.stroke()
    brushLastX = x
    brushLastY = y
  }

  function brushUp() {
    isBrushing = false
  }

  function clearBrush() {
    if (!brushCanvas || !brushCtx) return
    brushCtx.clearRect(0, 0, brushCanvas.width, brushCanvas.height)
    hasBrushStrokes = false
  }

  async function runAnalyze() {
    if (!uploadedImage) return
    analyzing = true
    const fd = new FormData()
    fd.set('image', uploadedImage)
    fd.set('levels', levels)

    if (selMode === 'rect' && sel) {
      const nw = displayToNatural(sel.dx, sel.dy)
      const n2 = displayToNatural(sel.dx + sel.dw, sel.dy + sel.dh)
      fd.set('selX', nw.x)
      fd.set('selY', nw.y)
      fd.set('selW', n2.x - nw.x)
      fd.set('selH', n2.y - nw.y)
    } else if (selMode === 'brush' && hasBrushStrokes && brushCanvas) {
      const maskBlob = await new Promise(resolve => brushCanvas.toBlob(resolve, 'image/png'))
      fd.set('brushMask', maskBlob, 'mask.png')
    }

    try {
      const res = await fetch('/dev/image-tool/analyze', { method: 'POST', body: fd })
      if (!res.ok) throw new Error('Analyze failed')
      analysis = await res.json()
    } catch (e) {
      alert('Error: ' + e.message)
    } finally {
      analyzing = false
    }
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '')
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    }
  }

  function toggleColor(hex) {
    const next = new Set(selectedColors)
    if (next.has(hex)) {
      next.delete(hex)
      if (primaryColor === hex) primaryColor = [...next][0] ?? null
    } else {
      next.add(hex)
      if (!primaryColor) primaryColor = hex
    }
    selectedColors = next
  }

  function pickColor(e) {
    const hex = e.target.value.replace('#', '')
    if (!analysis) {
    const next = new Set(selectedColors)
    next.add(hex)
    if (!primaryColor) primaryColor = hex
    selectedColors = next
    tolerance = 30
    return
    }
    const rgb = hexToRgb(hex)
    let closest = null
    let minDistSq = Infinity
    for (const c of analysis.colors) {
      const [r2, g2, b2] = c.rgb.match(/\d+/g).map(Number)
      const dsq = (rgb.r - r2) ** 2 + (rgb.g - g2) ** 2 + (rgb.b - b2) ** 2
      if (dsq < minDistSq) {
        minDistSq = dsq
        closest = c
      }
    }
    const dist = Math.sqrt(minDistSq)
    const tol = closest && dist < 80 ? Math.max(closest.suggestedTol, Math.floor(dist * 1.5)) : 28
    const next = new Set(selectedColors)
    next.add(hex)
    if (!primaryColor) primaryColor = hex
    selectedColors = next
    tolerance = Math.min(tol, 60)
  }

  function removeColor(hex) {
    const next = new Set(selectedColors)
    next.delete(hex)
    if (primaryColor === hex) primaryColor = [...next][0] ?? null
    selectedColors = next
  }

  async function runPrepare() {
    if (!uploadedImage || selectedColors.size === 0) return
    preparing = true
    resultUrl = null
    const fd = new FormData()
    fd.set('image', uploadedImage)
    fd.set('hex', [...selectedColors].join(','))
    fd.set('tolerance', tolerance)
    fd.set('posterize', posterize)
    fd.set('median', median)
    fd.set('minArea', minArea)
    try {
      const res = await fetch('/dev/image-tool/prepare', { method: 'POST', body: fd })
      if (!res.ok) throw new Error('Prepare failed')
      const blob = await res.blob()
      resultUrl = URL.createObjectURL(blob)
      resetJsonConfig()
    } catch (e) {
      alert('Error: ' + e.message)
    } finally {
      preparing = false
    }
  }
</script>

<svelte:head>
  <title>Toon Tone — Image Tool</title>
</svelte:head>

{#if !dev}
  <div class="notice">
    <strong>Not Available</strong>
    <p>This tool is only available in development mode.</p>
  </div>
{:else}
  <h1>Image Tool <span class="dev-badge">DEV</span></h1>

  <section>
    <h2>1. Upload Source Image</h2>
    <input type="file" accept="image/*" onchange={handleUpload} />
    {#if uploadedUrl}
      <div class="preview-wrap">
        <img
          bind:this={imgEl}
          class="upload-preview"
          src={uploadedUrl}
          alt="Uploaded preview"
          onload={onImgLoad}
        />
        {#if imgNatural.w > 0}
          {#if selMode === 'rect'}
            <div
              class="sel-layer"
              class:selecting={isSelecting || sel}
              onmousedown={selMouseDown}
              onmousemove={selMouseMove}
              onmouseup={selMouseUp}
              onmouseleave={selMouseUp}
            >
              {#if sel}
                <div class="sel-shade" style="left:{sel.dx}px; top:{sel.dy}px; width:{sel.dw}px; height:{sel.dh}px"></div>
              {:else if !isSelecting}
                <span class="sel-hint">Drag to select a region</span>
              {/if}
            </div>
            {#if sel}
              <button class="sel-clear" onclick={clearSel}
                style="left:{sel.dx + sel.dw}px; top:{sel.dy - 4}px">× clear</button>
            {/if}
          {:else}
            <canvas
              bind:this={brushCanvas}
              class="brush-canvas"
              class:active={hasBrushStrokes}
              onmousedown={brushDown}
              onmousemove={brushMove}
              onmouseup={brushUp}
              onmouseleave={brushUp}
            />
            {#if !hasBrushStrokes}
              <span class="brush-hint">Paint to select</span>
            {/if}
            {#if hasBrushStrokes}
              <button class="sel-clear" onclick={clearBrush}
                style="right:4px; top:4px">× clear</button>
            {/if}
          {/if}
        {/if}
      </div>
      <div class="sel-mode-toggle">
        <button class:active={selMode === 'rect'} onclick={() => { selMode = 'rect'; updateDisplaySize(); }}>
          Rectangle
        </button>
        <button class:active={selMode === 'brush'} onclick={() => { selMode = 'brush'; updateDisplaySize(); syncBrushCanvasSize(); }}>
          Brush
        </button>
      </div>
      {#if selMode === 'brush'}
        <label class="brush-size-label">
          Brush size:
          <input type="range" bind:value={brushSize} min="4" max="60" />
          <span class="val">{brushSize}px</span>
        </label>
      {/if}
    {/if}
  </section>

  <section>
    <h2>2. Analyze Colors</h2>
    <div class="row">
      <label>
        Posterize levels:
        <input type="number" bind:value={levels} min="2" max="16" />
      </label>
      <button onclick={runAnalyze} disabled={!uploadedImage || analyzing}>
        {analyzing ? 'Analyzing...' : 'Analyze'}
      </button>
    </div>

    {#if analysis}
      <div class="analysis-grid">
        <div>
          <h3>Posterized Preview</h3>
          <img src={analysis.previewDataUrl} alt="Posterized" class="preview-img" />
          <p class="dim">{analysis.selected ? 'Selected region' : 'Full image'}: {analysis.width}&times;{analysis.height}px &middot; {analysis.totalGroups} color groups (step&asymp;{analysis.step})</p>
        </div>
        <div class="table-wrap">
          <h3>Color Groups</h3>
          <p class="dim">{selectedColors.size} color{selectedColors.size !== 1 ? 's' : ''} selected</p>
          <table>
            <thead>
              <tr>
                <th></th>
                <th>#</th>
                <th>Color</th>
                <th>RGB</th>
                <th>Hex</th>
                <th>Pixels</th>
                <th>%</th>
                <th>Tol</th>
              </tr>
            </thead>
            <tbody>
              {#each analysis.colors as c, i}
                <tr class:selected={selectedColors.has(c.hex)}>
                  <td>
                    <input type="checkbox" checked={selectedColors.has(c.hex)} onchange={() => toggleColor(c.hex)} />
                  </td>
                  <td>{i + 1}</td>
                  <td><span class="swatch" style="background: #{c.hex}"></span></td>
                  <td><code>{c.rgb}</code></td>
                  <td><code>#{c.hex}</code></td>
                  <td>{c.count.toLocaleString()}</td>
                  <td>{c.pct}%</td>
                  <td>{c.suggestedTol}</td>
                </tr>
              {/each}
            </tbody>
          </table>
          {#if analysis.totalGroups > 50}
            <p class="dim">Showing top 50 of {analysis.totalGroups} groups</p>
          {/if}
        </div>
      </div>
      <div class="color-picker-bar">
        <label>
          <input type="color" onchange={pickColor} />
          Pick color
        </label>
      </div>
    {/if}
  </section>

  <section>
    <h2>3. Prepare Image</h2>

    {#if selectedColors.size > 0}
      <div class="selected-chips">
        {#each [...selectedColors] as hex}
          <span class="chip" class:primary={hex === primaryColor} style="background: #{hex}" onclick={() => primaryColor = hex} title={hex === primaryColor ? 'Game target color' : 'Click to set as game target'}>
            <span class="chip-star">{hex === primaryColor ? '★' : '☆'}</span>
            #{hex}
            <button class="chip-remove" onclick={(e) => { e.stopPropagation(); removeColor(hex); }}>×</button>
          </span>
        {/each}
      </div>
    {:else}
      <p class="dim">Check colors in the table above, or use the color picker</p>
    {/if}

    <div class="presets">
      <span class="dim">Preset:</span>
      <button class:active={posterize===0 && median===0 && minArea===0}
        onclick={() => { posterize=0; median=0; minArea=0; }}>MAX</button>
      <button class:active={posterize===8 && median===5 && minArea===50}
        onclick={() => { posterize=8; median=5; minArea=50; }}>Balanced</button>
      <button class:active={posterize===0 && median===5 && minArea===50}
        onclick={() => { posterize=0; median=5; minArea=50; }}>Quick</button>
    </div>

    <div class="param-grid">
      <label>
        Tolerance:
        <input type="number" bind:value={tolerance} min="1" max="100" />
      </label>
      <label>
        Posterize:
        <input type="number" bind:value={posterize} min="0" max="16" placeholder="0 = off" />
      </label>
      <label>
        Median:
        <input type="number" bind:value={median} min="0" max="15" placeholder="0 = off" />
      </label>
      <label>
        Min Area:
        <input type="number" bind:value={minArea} min="0" placeholder="0 = off" />
      </label>
      <button onclick={runPrepare} disabled={!uploadedImage || selectedColors.size === 0 || preparing}>
        {preparing ? 'Preparing...' : 'Prepare Image'}
      </button>
    </div>

    {#if resultUrl}
      <section>
        <h2>4. Refine & Export</h2>

        <div class="preview-wrap refine-result-wrap">
          <div class="result-preview" style="background: repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 50% / 16px 16px; position: relative;">
            <img src={resultUrl} alt="Result" onload={syncRefineCanvasSize} />
            <canvas
              bind:this={refineCanvas}
              class="refine-canvas"
              onmousedown={refineDown}
              onmousemove={refineMove}
              onmouseup={refineUp}
              onmouseleave={refineUp}
            />
          </div>
          {#if hasRefineStrokes}
            <button class="sel-clear" onclick={clearRefineCanvas}
              style="right:4px; top:4px">× clear</button>
          {:else}
            <span class="sel-hint">Paint to {refineMode === 'restore' ? 'restore' : 'erase'}</span>
          {/if}
        </div>

        <div class="refine-controls">
          <div class="sel-mode-toggle">
            <button class:active={refineMode === 'restore'} onclick={() => refineMode = 'restore'}>Restore</button>
            <button class:active={refineMode === 'erase'} onclick={() => refineMode = 'erase'}>Erase</button>
          </div>
          <label class="brush-size-label">
            Brush size:
            <input type="range" bind:value={refineSize} min="4" max="60" />
            <span class="val">{refineSize}px</span>
          </label>
          <button onclick={runRefine} disabled={!hasRefineStrokes || refining}>
            {refining ? 'Refining...' : 'Apply Refine'}
          </button>
        </div>

        <p><a download="prepared.avif" href={resultUrl}>Download AVIF</a></p>
      </section>
    {/if}
  </section>

  {#if jsonConfig.imageId}
    <section>
      <h2>5. Export to Collection</h2>
      <div class="json-grid">
        <label>packId:
          <select bind:value={packId} onchange={(e) => { showNewPack = e.target.value === '__new__'; if (!showNewPack) newPackName = ''; }}>
            {#each packList as pid}
              <option value={pid}>{pid}</option>
            {/each}
            <option value="__new__">Add new collection...</option>
          </select>
        </label>
        {#if showNewPack}
          <label>New collection name: <input type="text" bind:value={newPackName} oninput={(e) => { packId = e.target.value; }} /></label>
        {/if}
        <label>imageId: <input type="text" bind:value={jsonConfig.imageId} /></label>
        <label>character: <input type="text" bind:value={jsonConfig.character} /></label>
        <label>bodyPart: <input type="text" bind:value={jsonConfig.bodyPart} /></label>
        <label>difficulty:
          <select bind:value={jsonConfig.difficulty}>
            <option value="easy">easy</option>
            <option value="medium">medium</option>
            <option value="hard">hard</option>
          </select>
        </label>
        <label>hint: <input type="text" bind:value={jsonConfig.hint} /></label>
      </div>
      <p class="dim">
        targetColorHex: <strong>#{primaryColor ?? [...selectedColors][0]}</strong>
        {selectedColors.size > 1 ? `(+ ${selectedColors.size - 1} other color${selectedColors.size - 1 > 1 ? 's' : ''} matched in prepare)` : ''}
      </p>
      <pre class="json-block">{getJsonOutput()}</pre>
      <div class="btn-row">
        <button onclick={copyJson}>Copy JSON</button>
        <button onclick={downloadJson}>Download JSON</button>
        <button onclick={savePack} disabled={saving || !resultUrl}>
          {saving ? 'Saving...' : 'Save to Collection'}
        </button>
      </div>
      {#if savedOk}
        {#if savedOk.ok}
          <p class="success">Saved: {savedOk.path}</p>
        {:else}
          <p class="error">Error: {savedOk.error}</p>
        {/if}
      {/if}
    </section>
  {/if}
{/if}

<style>
  .notice {
    padding: 32px;
    text-align: center;
    color: #888;
  }
  .notice strong {
    display: block;
    font-size: 1.2em;
    margin-bottom: 8px;
  }
  h1 {
    margin-bottom: 24px;
  }
  .dev-badge {
    font-size: 0.6em;
    background: #e44;
    color: #fff;
    padding: 2px 8px;
    border-radius: 4px;
    vertical-align: middle;
  }
  section {
    margin-bottom: 32px;
    padding: 16px;
    border: 1px solid #ddd;
    border-radius: 8px;
  }
  section h2 {
    margin: 0 0 12px;
    font-size: 1.1em;
  }
  .row {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .row label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .preview-wrap {
    position: relative;
    display: inline-block;
    margin-top: 8px;
    overflow: hidden;
  }
  .refine-result-wrap {
    display: inline-block;
  }
  .refine-controls {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
    margin-top: 10px;
  }
  .btn-row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 8px;
  }
  .success { color: #155724; background: #d4edda; padding: 4px 10px; border-radius: 4px; font-size: 0.85em; display: inline-block; margin-top: 8px; }
  .error { color: #721c24; background: #f8d7da; padding: 4px 10px; border-radius: 4px; font-size: 0.85em; display: inline-block; margin-top: 8px; }
  .upload-preview {
    max-width: 400px;
    display: block;
    border: 1px solid #ccc;
  }
  .sel-layer {
    position: absolute;
    inset: 0;
    cursor: crosshair;
  }
  .sel-layer.selecting {
    background: rgba(0,0,0,0.3);
  }
  .sel-shade {
    position: absolute;
    background: transparent;
    box-shadow: 0 0 0 9999px rgba(0,0,0,0.3);
    border: 2px dashed #fff;
    pointer-events: none;
    z-index: 1;
  }
  .sel-hint {
    position: absolute;
    bottom: 8px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0,0,0,0.6);
    color: #fff;
    font-size: 0.75rem;
    padding: 2px 10px;
    border-radius: 4px;
    white-space: nowrap;
    pointer-events: none;
  }
  .sel-clear {
    position: absolute;
    z-index: 2;
    transform: translateY(-50%);
    background: #fff;
    border: 1px solid #aaa;
    border-radius: 4px;
    cursor: pointer;
    font-size: 0.75rem;
    padding: 1px 6px;
    line-height: 1.4;
  }
  .brush-canvas {
    position: absolute;
    inset: 0;
    cursor: crosshair;
    opacity: 0.45;
    border-radius: 0;
  }
  .brush-canvas.active {
    opacity: 0.55;
  }
  .brush-hint {
    position: absolute;
    bottom: 8px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0,0,0,0.6);
    color: #fff;
    font-size: 0.75rem;
    padding: 2px 10px;
    border-radius: 4px;
    white-space: nowrap;
    pointer-events: none;
  }
  .sel-mode-toggle {
    display: flex;
    gap: 6px;
    margin-top: 8px;
    justify-content: center;
  }
  .sel-mode-toggle button {
    font-size: 0.8em;
    padding: 2px 12px;
    border: 1px solid #aaa;
    background: #f5f5f5;
    cursor: pointer;
    border-radius: 4px;
  }
  .sel-mode-toggle button.active {
    background: #0066cc;
    color: #fff;
    border-color: #0066cc;
  }
  .brush-size-label {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    font-size: 0.85em;
    justify-content: center;
  }
  .brush-size-label input[type="range"] { width: 120px; }
  .val {
    min-width: 3.5ch;
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: #666;
  }
  .analysis-grid {
    display: flex;
    gap: 16px;
    margin-top: 12px;
    flex-wrap: wrap;
  }
  .preview-img {
    max-width: 300px;
    border: 1px solid #ccc;
  }
  .table-wrap {
    max-height: 500px;
    overflow-y: auto;
  }
  .table-wrap table {
    border-collapse: collapse;
    font-size: 0.85em;
  }
  .table-wrap th, .table-wrap td {
    padding: 3px 8px;
    text-align: left;
    border-bottom: 1px solid #eee;
    white-space: nowrap;
  }
  .table-wrap tr.selected {
    background: #e8f4ff;
  }
  .swatch {
    display: inline-block;
    width: 18px;
    height: 18px;
    border: 1px solid #888;
    vertical-align: middle;
    border-radius: 2px;
  }
  .dim {
    color: #888;
    font-size: 0.85em;
  }
  .color-picker-bar {
    margin-top: 12px;
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .color-picker-bar label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.9em;
  }
  .color-picker-bar input[type="color"] {
    width: 36px;
    height: 30px;
    padding: 0;
    border: 1px solid #aaa;
    cursor: pointer;
  }
  .selected-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border: 1px solid #888;
    border-radius: 4px;
    font-size: 0.8em;
    font-family: monospace;
    color: #000;
    text-shadow: 0 0 3px rgba(255,255,255,0.7);
  }
  .chip.primary {
    outline: 2px solid #000;
    outline-offset: 1px;
  }
  .chip-star { cursor: pointer; user-select: none; }
  .chip-remove {
    background: none;
    border: none;
    cursor: pointer;
    font-size: 1em;
    padding: 0 2px;
    line-height: 1;
    color: inherit;
  }
  .presets {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-bottom: 10px;
  }
  .presets button {
    font-size: 0.8em;
    padding: 2px 10px;
    border: 1px solid #aaa;
    background: #f5f5f5;
    cursor: pointer;
    border-radius: 4px;
  }
  .presets button.active {
    background: #0066cc;
    color: #fff;
    border-color: #0066cc;
  }
  .param-grid {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: end;
  }
  .param-grid label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 0.85em;
  }
  .param-grid input {
    width: 80px;
  }
  .result {
    margin-top: 16px;
  }
  .result-preview {
    display: inline-block;
    border: 1px solid #ccc;
    border-radius: 4px;
    overflow: hidden;
    max-width: 600px;
  }
  .result-preview img {
    display: block;
    max-width: 100%;
    height: auto;
  }
  .refine-canvas {
    position: absolute;
    inset: 0;
    cursor: crosshair;
    opacity: 0.4;
    border-radius: 0;
  }
  .json-grid {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 12px;
  }
  .json-grid label {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.85em;
  }
  .json-grid input, .json-grid select {
    padding: 2px 6px;
    border: 1px solid #aaa;
    border-radius: 3px;
  }
  .json-grid input { flex: 1; min-width: 200px; }
  .json-block {
    background: #f5f5f5;
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 12px;
    font-size: 0.8em;
    overflow-x: auto;
    max-width: 600px;
  }
</style>
