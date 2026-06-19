<script>
  import { page } from '$app/stores'
  import { onMount, onDestroy } from 'svelte'
  import {
    connect, on, leaveRoom, getStoredSession, clearSession,
    updateSettings, toggleReady, startGame, getRoomState
  } from '$lib/socket.js'

  let roomId = $derived($page.params.roomId)
  let session = $state(getStoredSession())
  let players = $state([])
  let hostId = $state(null)
  let settings = $state(null)
  let gameState = $state('lobby')
  let myPlayerId = $state(session?.sessionToken || null)
  let isHost = $state(false)
  let loading = $state(true)
  let starting = $state(false)
  let startError = $state('')
  let copied = $state(false)

  let roundCount = $state(8)
  let timePerRound = $state(60)
  let inputMode = $state('all')
  let collection = $state('')
  let votingEnabled = $state(false)
  let packList = $state([])

  let unsubs = []

  onMount(async () => {
    if (!session || session.roomId !== roomId) {
      window.location.href = '/'
      return
    }
    const s = connect()
    const unsub1 = on('room_state', (data) => {
      players = data.players
      hostId = data.hostId
      settings = data.settings
      gameState = data.gameState
      isHost = myPlayerId === data.hostId
      if (data.settings) {
        roundCount = data.settings.roundCount
        timePerRound = data.settings.timePerRound
        inputMode = data.settings.inputMode
        collection = data.settings.collection
        votingEnabled = data.settings.votingEnabled
      }
      if (data.gameState === 'playing' || data.gameState === 'results') {
        window.location.href = `/play/${roomId}`
      }
      loading = false
    })
    const unsub2 = on('host_migrated', (data) => {
      hostId = data.hostId
      isHost = myPlayerId === data.hostId
    })
    const unsub3 = on('game_started', () => {
      window.location.href = `/play/${roomId}`
    })
    unsubs = [unsub1, unsub2, unsub3]
    const res = await getRoomState()
    if (res.ok) {
      players = res.players
      hostId = res.hostId
      settings = res.settings
      gameState = res.gameState
      isHost = myPlayerId === res.hostId
      if (res.settings) {
        roundCount = res.settings.roundCount
        timePerRound = res.settings.timePerRound
        inputMode = res.settings.inputMode
        collection = res.settings.collection
        votingEnabled = res.settings.votingEnabled
      }
      if (res.gameState !== 'lobby') {
        window.location.href = `/play/${roomId}`
        return
      }
    }
    loading = false
    try {
      const r = await fetch('/api/packs')
      if (r.ok) packList = (await r.json()).sort((a, b) => a.packId.localeCompare(b.packId))
    } catch {}
  })

  onDestroy(() => {
    for (const u of unsubs) u()
  })

  function handleCopy() {
    navigator.clipboard.writeText(roomId)
    copied = true
    setTimeout(() => copied = false, 2000)
  }

  function handleLeave() {
    leaveRoom()
    window.location.href = '/'
  }

  function handleUpdateSettings() {
    updateSettings({ roundCount, timePerRound, inputMode, collection, votingEnabled })
  }

  function handleStartGame() {
    starting = true; startError = ''
    startGame().then(res => {
      starting = false
      if (!res.ok) startError = res.error || 'Failed to start'
    })
  }

  function myPlayer() { return players.find(p => p.id === myPlayerId) }
</script>

<svelte:head>
  <title>Toon Tone – Lobby {roomId}</title>
</svelte:head>

<main>
  {#if loading}
    <p class="loading">Loading lobby...</p>
  {:else}
    <div class="header">
      <h1>Lobby</h1>
      <div class="room-code">
        <code>{roomId}</code>
        <button class="copy-btn" onclick={handleCopy}>{copied ? 'Copied!' : 'Copy'}</button>
      </div>
    </div>

    <div class="grid">
      <section class="players-section">
        <h2>Players ({players.length})</h2>
        <div class="player-list">
          {#each players as p}
            <div class="player-row" class:me={p.id === myPlayerId} class:offline={p.offline}>
              <span class="player-name">{p.name}</span>
              {#if p.id === hostId}
                <span class="host-badge">HOST</span>
              {/if}
              {#if p.offline}
                <span class="status offline">disconnected</span>
              {:else if p.ready}
                <span class="status ready">ready</span>
              {:else if p.id === hostId}
                <span class="status host-status">—</span>
              {:else}
                <span class="status not-ready">not ready</span>
              {/if}
            </div>
          {/each}
        </div>
        {#if players.length < 2}
          <p class="hint">Share the room code so others can join</p>
        {/if}
      </section>

      <section class="settings-section">
        {#if isHost}
          <h2>Game Settings</h2>
          <div class="settings-form">
            <label>
              Rounds
              <input type="range" bind:value={roundCount} min="1" max="20" onchange={handleUpdateSettings} />
              <span class="val">{roundCount}</span>
            </label>
            <label>
              Time per round
              <select bind:value={timePerRound} onchange={handleUpdateSettings}>
                <option value={30}>30s</option>
                <option value={45}>45s</option>
                <option value={60}>60s</option>
                <option value={90}>90s</option>
              </select>
            </label>
            <label>
              Input mode
              <select bind:value={inputMode} onchange={handleUpdateSettings}>
                <option value="all">All</option>
                <option value="hsb">HSB Sliders</option>
                <option value="wheel">Color Wheel</option>
                <option value="palette">Palette</option>
              </select>
            </label>
            <label>
              Collection
              <select bind:value={collection} onchange={handleUpdateSettings}>
                <option value="">— Select —</option>
                {#each packList as pack}
                  <option value={pack.packId}>{pack.name}</option>
                {/each}
              </select>
            </label>
            <label class="checkbox-label">
              <input type="checkbox" bind:checked={votingEnabled} onchange={handleUpdateSettings} />
              Enable collection voting
            </label>
          </div>
        {:else}
          <h2>Settings</h2>
          {#if settings}
            <div class="settings-view">
              <p>Rounds: <strong>{settings.roundCount}</strong></p>
              <p>Time: <strong>{settings.timePerRound}s</strong></p>
              <p>Input: <strong>{settings.inputMode}</strong></p>
              <p>Collection: <strong>{settings.collection || '—'}</strong></p>
              <p>Voting: <strong>{settings.votingEnabled ? 'Yes' : 'No'}</strong></p>
            </div>
          {:else}
            <p class="dim">Waiting for settings...</p>
          {/if}
        {/if}
      </section>
    </div>

    <div class="actions">
      {#if isHost}
        <button class="start-btn" onclick={handleStartGame} disabled={starting || !collection || players.length < 1}>
          {starting ? 'Starting...' : 'Start Game'}
        </button>
        {#if startError}
          <p class="error">{startError}</p>
        {/if}
      {:else}
        <button class="ready-btn" class:ready={myPlayer()?.ready} onclick={toggleReady}>
          {myPlayer()?.ready ? 'Ready!' : 'Click when ready'}
        </button>
        <p class="waiting">Waiting for host to start the game...</p>
      {/if}
      <button class="leave-btn" onclick={handleLeave}>Leave Room</button>
    </div>
  {/if}
</main>

<style>
  main { max-width: 700px; margin: 2rem auto; font-family: system-ui, sans-serif; padding: 0 1rem; }
  .loading { color: #888; text-align: center; }
  .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
  .header h1 { margin: 0; font-size: 1.5rem; }
  .room-code { display: flex; align-items: center; gap: 0.5rem; }
  .room-code code { font-size: 1.4rem; letter-spacing: 0.1em; background: #f0f0f0; padding: 0.25rem 0.75rem; border-radius: 6px; }
  .copy-btn { font-size: 0.8rem; padding: 0.2rem 0.6rem; border: 1px solid #aaa; border-radius: 4px; background: #fff; cursor: pointer; }
  .grid { display: flex; gap: 1.5rem; flex-wrap: wrap; }
  section { flex: 1; min-width: 280px; }
  section h2 { margin: 0 0 0.75rem; font-size: 1rem; }
  .player-list { display: flex; flex-direction: column; gap: 0.4rem; }
  .player-row { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem; border-radius: 6px; background: #fafafa; }
  .player-row.me { background: #e8f4ff; }
  .player-row.offline { opacity: 0.5; }
  .player-name { flex: 1; font-weight: 500; }
  .host-badge { font-size: 0.65rem; background: #333; color: #fff; padding: 0.1rem 0.4rem; border-radius: 3px; letter-spacing: 0.05em; }
  .status { font-size: 0.75rem; }
  .status.ready { color: #155724; }
  .status.not-ready { color: #888; }
  .status.offline { color: #999; }
  .status.host-status { color: #ccc; }
  .hint { font-size: 0.8rem; color: #999; margin: 0.75rem 0 0; }
  .settings-form { display: flex; flex-direction: column; gap: 0.6rem; }
  .settings-form label { display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; }
  .settings-form label input[type="range"] { flex: 1; }
  .settings-form label select { flex: 1; padding: 0.25rem; }
  .val { min-width: 2.5ch; text-align: right; color: #666; font-variant-numeric: tabular-nums; }
  .checkbox-label { display: flex !important; flex-direction: row !important; gap: 0.5rem; }
  .checkbox-label input { width: auto; }
  .settings-view { font-size: 0.85rem; }
  .settings-view p { margin: 0.3rem 0; }
  .dim { color: #888; font-size: 0.85rem; }
  .actions { display: flex; flex-direction: column; align-items: center; gap: 0.75rem; margin-top: 1.5rem; }
  .start-btn { padding: 0.75rem 2rem; font-size: 1.1rem; font-weight: 600; background: #0066cc; color: #fff; border: none; border-radius: 8px; cursor: pointer; }
  .start-btn:disabled { background: #aaa; cursor: default; }
  .ready-btn { padding: 0.75rem 2rem; font-size: 1rem; font-weight: 600; border: 2px solid #0066cc; background: #fff; color: #0066cc; border-radius: 8px; cursor: pointer; }
  .ready-btn.ready { background: #d4edda; border-color: #155724; color: #155724; }
  .waiting { color: #888; font-size: 0.85rem; margin: 0; }
  .leave-btn { font-size: 0.8rem; padding: 0.3rem 1rem; border: 1px solid #ccc; background: #fff; border-radius: 4px; cursor: pointer; color: #888; }
  .error { color: #721c24; background: #f8d7da; padding: 0.5rem; border-radius: 6px; font-size: 0.85rem; margin-top: 0.5rem; }
</style>
