<script>
  import MaskedImage from '$lib/components/MaskedImage.svelte'

  let packs = $state([])
  let loading = $state(true)

  $effect(() => {
    fetch('/api/packs')
      .then(r => r.json())
      .then(data => { packs = data; loading = false })
      .catch(() => { loading = false })
  })

  function cardLink(pack, card) {
    return `/cards/${pack.packId}/${card.imageId}`
  }

  function imageUrl(pack, card) {
    return `/assets/images/${pack.packId}/${card.imageFile}`
  }
</script>

<svelte:head>
  <title>Toon Tone – Cards</title>
</svelte:head>

<main>
  <h1>Cards</h1>
  <p class="sub">Select a card to play</p>

  {#if loading}
    <p class="loading">Loading packs…</p>
  {:else if packs.length === 0}
    <p class="loading">No packs found.</p>
  {:else}
    {#each packs as pack}
      <section>
        <h2>{pack.name}</h2>
        <p class="pack-id">{pack.packId}</p>
        <div class="grid">
          {#each pack.images as card}
            <a href={cardLink(pack, card)} class="card-tile">
              <MaskedImage
                imageFile={imageUrl(pack, card)}
                color={card.targetColorHex}
                alt={`${card.character} ${card.bodyPart}`}
              />
              <div class="card-info">
                <strong>{card.character}</strong>
                <span class="part">{card.bodyPart}</span>
                <span class="diff {card.difficulty}">{card.difficulty}</span>
              </div>
            </a>
          {/each}
        </div>
      </section>
    {/each}
  {/if}

  <nav><a href="/">POC</a> · <a href="/dev/image-tool">Image Tool</a></nav>
</main>

<style>
  main { max-width: 900px; margin: 2rem auto; font-family: system-ui, sans-serif; }
  h1 { margin: 0; font-size: 2rem; }
  .sub { color: #666; margin: 0 0 1.5rem; }
  .loading { color: #888; }
  section { margin-bottom: 2rem; }
  section h2 { margin: 0 0 0.25rem; }
  .pack-id { margin: 0 0 1rem; font-size: 0.8rem; color: #999; }
  .grid { display: flex; flex-wrap: wrap; gap: 1rem; }
  .card-tile {
    display: block;
    width: 220px;
    border: 1px solid #eee;
    border-radius: 12px;
    padding: 0.75rem;
    text-decoration: none;
    color: inherit;
    transition: box-shadow 0.15s;
  }
  .card-tile:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.1); }
  .card-tile :global(.mask-wrapper) { width: 100%; }
  .card-tile :global(.mask-wrapper img) { width: 100%; height: auto; }
  .card-info {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    margin-top: 0.5rem;
    font-size: 0.85rem;
  }
  .part { color: #888; }
  .diff {
    display: inline-block;
    width: fit-content;
    padding: 0.1rem 0.4rem;
    border-radius: 4px;
    font-size: 0.75rem;
    text-transform: uppercase;
  }
  .diff.easy { background: #d4edda; color: #155724; }
  .diff.medium { background: #fff3cd; color: #856404; }
  .diff.hard { background: #f8d7da; color: #721c24; }
  nav { margin-top: 2rem; font-size: 0.85rem; color: #888; }
  nav a { color: #666; text-decoration: none; }
  nav a:hover { text-decoration: underline; }
</style>
