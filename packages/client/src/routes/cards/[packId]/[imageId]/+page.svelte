<script>
  import { page } from '$app/stores'
  import MaskedImage from '$lib/components/MaskedImage.svelte'

  let card = $state(null)
  let packName = $state('')
  let hue = $state(60)
  let sat = $state(70)
  let light = $state(60)
  let loading = $state(true)

  let checked = $state(false)
  let score = $state(null)

  let color = $derived(`hsl(${hue}, ${sat}%, ${light}%)`)

  let matchedHex = $derived.by(() => {
    if (!card) return null
    return card.targetColorHex.toLowerCase()
  })
  let currentHex = $derived.by(() => {
    return hslToHex(hue, sat, light)
  })
  let isCorrect = $derived(currentHex === matchedHex)

  let scoreLabel = $derived.by(() => {
    if (score === null) return ''
    if (score >= 9.5) return 'Perfect!'
    if (score >= 8.0) return 'Close!'
    if (score >= 6.0) return 'Not bad'
    if (score >= 4.0) return 'Getting warmer'
    return 'Way off'
  })

  const SCORE_WEIGHTS = { hue: 0.50, sat: 0.20, light: 0.30 }
  const SCORE_POWER = 1.5

  function hslScore(h1, s1, l1, h2, s2, l2) {
    const dh = Math.min(Math.abs(h1 - h2), 360 - Math.abs(h1 - h2)) / 180
    const ds = Math.abs(s1 - s2) / 100
    const dl = Math.abs(l1 - l2) / 100
    const dist = Math.sqrt(
      SCORE_WEIGHTS.hue * dh ** 2 +
      SCORE_WEIGHTS.sat * ds ** 2 +
      SCORE_WEIGHTS.light * dl ** 2
    )
    return +(10 - 9 * dist ** SCORE_POWER).toFixed(2)
  }

  function checkAnswer() {
    const c = card
    if (!c) return
    const target = hexToHsl(c.targetColorHex)
    score = hslScore(hue, sat, light, target.h, target.s, target.l)
    checked = true
  }

  function hexToHsl(hex) {
    let r = parseInt(hex.slice(1, 3), 16) / 255
    let g = parseInt(hex.slice(3, 5), 16) / 255
    let b = parseInt(hex.slice(5, 7), 16) / 255
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
    let h = 0, s = 0, l = (mx + mn) / 2
    if (mx !== mn) {
      const d = mx - mn
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
      switch (mx) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) * 60; break
        case g: h = ((b - r) / d + 2) * 60; break
        case b: h = ((r - g) / d + 4) * 60; break
      }
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) }
  }

  $effect(() => {
    const p = $page.params
    fetch('/api/packs')
      .then(r => r.json())
      .then(data => {
        for (const pack of data) {
          if (pack.packId === p.packId) {
            const found = pack.images.find(c => c.imageId === p.imageId)
            if (found) {
              card = found
              packName = pack.name
            }
            break
          }
        }
        loading = false
      })
      .catch(() => { loading = false })
  })

  function hslToHex(h, s, l) {
    s /= 100; l /= 100
    const a = s * Math.min(l, 1 - l)
    const f = n => {
      const k = (n + h / 30) % 12
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
      return Math.round(255 * color).toString(16).padStart(2, '0')
    }
    return `#${f(0)}${f(8)}${f(4)}`
  }

  function imageUrl() {
    if (!card) return ''
    return `/assets/images/${$page.params.packId}/${card.imageFile}`
  }
</script>

<svelte:head>
  <title>Toon Tone – {card?.character ?? 'Loading…'}</title>
</svelte:head>

<main>
  {#if loading}
    <p class="loading">Loading card…</p>
  {:else if !card}
    <p class="loading">Card not found.</p>
    <a href="/cards" class="back">← Back to cards</a>
  {:else}
    <a href="/cards" class="back">← {packName}</a>

    <div class="play-area">
      <div class="image-col">
        <MaskedImage
          imageFile={imageUrl()}
          {color}
          alt={`${card.character} ${card.bodyPart}`}
        />
      </div>

      <div class="controls-col">
        <h2>{card.character}</h2>
        <p class="detail">{card.bodyPart}</p>
        <p class="hint">💡 {card.hint}</p>

        <div class="sliders">
          <label>
            Hue
            <input type="range" bind:value={hue} min="0" max="360" />
            <span class="val">{hue}</span>
          </label>
          <label>
            Saturation
            <input type="range" bind:value={sat} min="0" max="100" />
            <span class="val">{sat}%</span>
          </label>
          <label>
            Lightness
            <input type="range" bind:value={light} min="0" max="100" />
            <span class="val">{light}%</span>
          </label>
        </div>

        <div class="swatch" style="background: {color}">
          <code>{color}</code>
        </div>

        <button class="check-btn" onclick={checkAnswer} disabled={checked}>
          Check
        </button>

        {#if checked}
          <div class="score-card" class:perfect={score >= 9.5} class:good={score >= 8 && score < 9.5} class:ok={score >= 6 && score < 8} class:bad={score < 6}>
            <div class="color-compare">
              <div class="color-side">
                <span class="color-label">Your guess</span>
                <div class="color-swatch" style="background: {color}"></div>
                <code>{color}</code>
              </div>
              <div class="color-vs">vs</div>
              <div class="color-side">
                <span class="color-label">Original</span>
                <div class="color-swatch" style="background: {card.targetColorHex}"></div>
                <code>{card.targetColorHex}</code>
              </div>
            </div>
            <div class="score-value">{score}</div>
            <div class="score-label">{scoreLabel}</div>
            {#if score < 10}
              <p class="target-hint">Target was <strong>{card.targetColorHex}</strong></p>
            {/if}
            <button class="again-btn" onclick={() => { checked = false; score = null }}>Try Again</button>
          </div>
          <div class="original-section">
            <MaskedImage
              imageFile={imageUrl()}
              color={card.targetColorHex}
              alt={`${card.character} ${card.bodyPart} (original)`}
            />
            <p class="original-label">Original card</p>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</main>

<style>
  main { max-width: 1000px; margin: 2rem auto; font-family: system-ui, sans-serif; padding: 0 1rem; }
  .loading { color: #888; }
  .back {
    display: inline-block;
    margin-bottom: 1rem;
    color: #666;
    text-decoration: none;
    font-size: 0.9rem;
  }
  .back:hover { text-decoration: underline; }
  .play-area {
    display: flex;
    gap: 2rem;
    align-items: flex-start;
  }
  .image-col { flex: 1; }
  .image-col :global(.mask-wrapper) { width: 100%; }
  .image-col :global(.mask-wrapper img) { width: 100%; height: auto; }
  .controls-col {
    flex: 0 0 320px;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1.5rem;
    background: #fafafa;
    border-radius: 12px;
  }
  h2 { margin: 0; }
  .detail { margin: 0; color: #666; font-size: 0.9rem; }
  .hint { margin: 0; font-size: 0.9rem; color: #888; }
  .sliders { display: flex; flex-direction: column; gap: 0.75rem; }
  .sliders label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-size: 0.9rem;
  }
  .sliders label input[type="range"] { flex: 1; }
  .val {
    min-width: 3.5ch;
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: #666;
  }
  .swatch {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 48px;
    border-radius: 8px;
  }
  .swatch code {
    background: rgba(255,255,255,0.7);
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    font-size: 0.85rem;
  }
  .check-btn {
    padding: 0.6rem;
    font-size: 1.1rem;
    font-weight: 600;
    background: #0066cc;
    color: #fff;
    border: none;
    border-radius: 8px;
    cursor: pointer;
  }
  .check-btn:disabled { background: #aaa; cursor: default; }
  .score-card {
    text-align: center;
    padding: 1rem;
    border-radius: 8px;
  }
  .score-card.perfect { background: #d4edda; }
  .score-card.good { background: #d1ecf1; }
  .score-card.ok { background: #fff3cd; }
  .score-card.bad { background: #f8d7da; }
  .score-value { font-size: 2.5rem; font-weight: 700; }
  .score-label { font-size: 1rem; margin-bottom: 0.5rem; color: #555; }
  .target-hint { font-size: 0.85rem; color: #888; margin: 0.25rem 0; }
  .again-btn {
    margin-top: 0.5rem;
    font-size: 0.85rem;
    padding: 0.3rem 1rem;
    border: 1px solid #aaa;
    background: #fff;
    border-radius: 6px;
    cursor: pointer;
  }
  .color-compare {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }
  .color-side {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .color-side .color-swatch {
    width: 60px;
    height: 60px;
    border-radius: 8px;
    border: 2px solid #ddd;
  }
  .color-side code {
    font-size: 0.7rem;
    background: rgba(255,255,255,0.6);
    padding: 1px 4px;
    border-radius: 3px;
  }
  .color-label {
    font-size: 0.75rem;
    color: #666;
  }
  .color-vs {
    font-size: 0.8rem;
    color: #999;
    font-style: italic;
  }
  .original-section {
    margin-top: 1rem;
    text-align: center;
  }
  .original-section :global(.mask-wrapper) {
    width: 100%;
  }
  .original-section :global(.mask-wrapper img) {
    width: 100%;
    height: auto;
  }
  .original-label {
    font-size: 0.8rem;
    color: #888;
    margin: 0.25rem 0 0;
  }
</style>
