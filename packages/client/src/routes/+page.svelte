<script>
  import { createRoom, joinRoom, getStoredSession } from '$lib/socket.js'
  import { onMount } from 'svelte'

  let tab = $state('create')
  let name = $state('')
  let joinCode = $state('')
  let joinName = $state('')
  let password = $state('')
  let joinPassword = $state('')
  let loading = $state(false)
  let error = $state('')
  let joiningExisting = $state(false)

  onMount(() => {
    const session = getStoredSession()
    if (session) {
      joiningExisting = true
    }
  })

  async function handleCreate() {
    loading = true; error = ''
    const res = await createRoom(password)
    if (res.ok) {
      window.location.href = `/lobby/${res.roomId}`
    } else {
      error = res.error || 'Failed to create room'
      loading = false
    }
  }

  async function handleJoin() {
    if (!joinName.trim()) { error = 'Enter your name'; return }
    loading = true; error = ''
    const res = await joinRoom(joinCode.toUpperCase(), joinName.trim(), joinPassword)
    if (res.ok) {
      window.location.href = `/lobby/${res.roomId}`
    } else {
      error = res.error || 'Failed to join room'
      loading = false
    }
  }

  function reconnect() {
    const session = getStoredSession()
    if (session) window.location.href = `/lobby/${session.roomId}`
  }
</script>

<svelte:head>
  <title>Toon Tone</title>
</svelte:head>

<main>
  <h1>Toon Tone</h1>
  <p class="sub">Multiplayer colour-guessing game</p>

  {#if joiningExisting}
    <div class="card reconnect-card">
      <p>You have an active session.</p>
      <button onclick={reconnect}>Rejoin Room</button>
      <button class="secondary" onclick={() => { joiningExisting = false }}>Start Fresh</button>
    </div>
  {:else}
    <div class="tabs">
      <button class:active={tab === 'create'} onclick={() => tab = 'create'}>Create Room</button>
      <button class:active={tab === 'join'} onclick={() => tab = 'join'}>Join Room</button>
    </div>

    {#if tab === 'create'}
      <div class="card">
        <h2>Create a Room</h2>
        <p class="desc">You'll be the host and can configure the game settings.</p>
        <label>
          Room password <span class="dim">(optional)</span>
          <input type="text" bind:value={password} placeholder="Leave blank for no password" />
        </label>
        <button onclick={handleCreate} disabled={loading}>
          {loading ? 'Creating...' : 'Create Room'}
        </button>
      </div>
    {:else}
      <div class="card">
        <h2>Join a Room</h2>
        <label>
          Room code
          <input type="text" bind:value={joinCode} placeholder="e.g. ABC123" maxlength="6" style="text-transform: uppercase" class="code-input" />
        </label>
        <label>
          Your name
          <input type="text" bind:value={joinName} placeholder="Enter your display name" maxlength="20" />
        </label>
        <label>
          Password <span class="dim">(if required)</span>
          <input type="text" bind:value={joinPassword} placeholder="Leave blank if no password" />
        </label>
        <button onclick={handleJoin} disabled={loading || !joinName.trim()}>
          {loading ? 'Joining...' : 'Join Room'}
        </button>
      </div>
    {/if}

    {#if error}
      <p class="error">{error}</p>
    {/if}
  {/if}

  <nav>
    <a href="/cards">Browse Cards</a> &middot; <a href="/dev/image-tool">Image Tool</a>
  </nav>
</main>

<style>
  main { max-width: 480px; margin: 3rem auto; font-family: system-ui, sans-serif; text-align: center; padding: 0 1rem; }
  h1 { margin: 0; font-size: 2.5rem; letter-spacing: -0.02em; }
  .sub { color: #666; margin: 0.25rem 0 1.5rem; }
  .tabs { display: flex; gap: 0; margin-bottom: 1rem; border-radius: 8px; overflow: hidden; border: 1px solid #ddd; }
  .tabs button { flex: 1; padding: 0.6rem; border: none; background: #f5f5f5; cursor: pointer; font-size: 0.95rem; }
  .tabs button.active { background: #0066cc; color: #fff; font-weight: 600; }
  .card { background: #fafafa; border: 1px solid #eee; border-radius: 12px; padding: 1.5rem; text-align: left; }
  .reconnect-card { text-align: center; }
  .reconnect-card p { margin: 0 0 1rem; }
  .card h2 { margin: 0 0 0.5rem; font-size: 1.1rem; }
  .desc { color: #888; font-size: 0.85rem; margin: 0 0 1rem; }
  .card label { display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 0.75rem; font-size: 0.9rem; }
  .card input { padding: 0.5rem; border: 1px solid #ccc; border-radius: 6px; font-size: 0.95rem; }
  .card input.code-input { font-family: monospace; font-size: 1.1rem; letter-spacing: 0.15em; }
  .card button { width: 100%; padding: 0.65rem; font-size: 1rem; font-weight: 600; background: #0066cc; color: #fff; border: none; border-radius: 8px; cursor: pointer; margin-top: 0.5rem; }
  .card button:disabled { background: #aaa; cursor: default; }
  .card button.secondary { background: #fff; color: #333; border: 1px solid #ccc; margin-top: 0.5rem; }
  .dim { color: #999; font-size: 0.8rem; }
  .error { color: #721c24; background: #f8d7da; padding: 0.5rem; border-radius: 6px; font-size: 0.85rem; margin-top: 1rem; }
  nav { margin-top: 1.5rem; font-size: 0.85rem; color: #888; }
  nav a { color: #666; text-decoration: none; }
  nav a:hover { text-decoration: underline; }
</style>
