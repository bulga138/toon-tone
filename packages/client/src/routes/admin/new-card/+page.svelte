<script>
  import MaskedImage from '$lib/components/MaskedImage.svelte'

  let color = $state('#e0e0e0')
  let hex = $state('e8a040')
  let packId = $state('core-90s')
  let imageId = $state('')
  let character = $state('')
  let bodyPart = $state('')
  let difficulty = $state('medium')
  let hint = $state('')
  let previewFile = $state('')
  let packs = $state([])

  $effect(() => {
    color = hex.startsWith('#') ? hex : '#' + hex
  })

  async function loadPacks () {
    const res = await fetch('/api/packs')
    packs = await res.json()
  }

  function onImagePick (e) {
    const file = e.target.files[0]
    if (!file) return
    previewFile = URL.createObjectURL(file)
  }
</script>

<svelte:head>
  <title>Admin – New Card</title>
</svelte:head>

<main>
  <h1>New Card</h1>

  <div class="layout">
    <fieldset>
      <legend>Image</legend>
      <input type="file" accept="image/png,image/jpeg,image/avif" onchange={onImagePick} />
      {#if previewFile}
        <div class="preview">
          <MaskedImage imageFile={previewFile} {color} alt="Preview" />
        </div>
      {/if}
    </fieldset>

    <fieldset>
      <legend>Metadata</legend>
      <label>Character <input bind:value={character} /></label>
      <label>Body Part <input bind:value={bodyPart} /></label>
      <label>Hint <input bind:value={hint} /></label>
      <label>
        Difficulty
        <select bind:value={difficulty}>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </label>
      <label>
        Pack
        <select bind:value={packId}>
          {#each packs as p}
            <option value={p.packId}>{p.name}</option>
          {/each}
        </select>
      </label>
      <button onclick={loadPacks}>Load packs</button>
    </fieldset>

    <fieldset>
      <legend>Target Color</legend>
      <label>
        Hex
        <input bind:value={hex} placeholder="e8a040" />
      </label>
      <div class="swatch" style="background: {color}">
        <code>{color}</code>
      </div>
    </fieldset>
  </div>
</main>

<style>
  main { max-width: 800px; margin: 2rem auto; font-family: system-ui, sans-serif; }
  h1 { margin: 0 0 1rem; }
  .layout { display: flex; flex-direction: column; gap: 1rem; }
  fieldset { border: 1px solid #ddd; border-radius: 8px; padding: 1rem; }
  legend { font-weight: 600; padding: 0 0.5rem; }
  label { display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 0.75rem; font-size: 0.9rem; }
  input, select { padding: 0.4rem 0.6rem; border: 1px solid #ccc; border-radius: 4px; }
  .preview { margin-top: 0.5rem; }
  .swatch { height: 32px; border-radius: 4px; display: flex; align-items: center; justify-content: center; }
  .swatch code { background: rgba(255,255,255,0.7); padding: 0.1rem 0.4rem; border-radius: 3px; }
  button { padding: 0.4rem 1rem; cursor: pointer; }
</style>
