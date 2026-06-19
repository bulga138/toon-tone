<script>
  import { page } from '$app/stores'
  import { onMount, onDestroy } from 'svelte'
  import { connect, on, submitGuess, getStoredSession, leaveRoom } from '$lib/socket.js'

  let roomId = $derived($page.params.roomId)
  let session = $state(getStoredSession())
  let phase = $state('connecting')
  let round = $state(null)
  let totalRounds = $state(0)
  let imageUrl = $state('')
  let timeLimit = $state(60)
  let timeLeft = $state(0)
  let inputMode = $state('all')
  let serverTimestamp = $state(0)

  let hue = $state(40)
  let sat = $state(60)
  let light = $state(70)
  let color = $derived(`hsl(${hue}, ${sat}%, ${light}%)`)
  let submitted = $state(false)

  let results = $state(null)
  let gameOver = $state(false)
  let leaderboard = $state([])
  let correctHex = $state('')

  let error = $state('')
  let unsubs = []
  let timerInterval

  onMount(() => {
    if (!session || session.roomId !== roomId) {
      window.location.href = '/'
      return
    }
    const s = connect()
    unsubs = [
      on('round_start', (data) => {
        round = data.round
        totalRounds = data.totalRounds
        imageUrl = data.imageUrl
        timeLimit = data.timeLimit
        inputMode = data.inputMode
        serverTimestamp = data.serverTimestamp
        submitted = false
        results = null
        phase = 'playing'
        startTimer(data.serverTimestamp, data.timeLimit)
      }),
      on('round_result', (data) => {
        results = data.results
        correctHex = data.correctColorHex
        leaderboard = data.leaderboard
        phase = 'results'
        clearInterval(timerInterval)
      }),
      on('game_over', (data) => {
        gameOver = true
        leaderboard = data.leaderboard
        phase = 'over'
      }),
      on('player_submitted', () => {}),
      on('room_state', (data) => {
        if (data.gameState === 'lobby') window.location.href = `/lobby/${roomId}`
      })
    ]
  })

  onDestroy(() => {
    for (const u of unsubs) u()
    clearInterval(timerInterval)
  })

  function startTimer(ts, limit) {
    clearInterval(timerInterval)
    const update = () => {
      const elapsed = (Date.now() - ts) / 1000
      timeLeft = Math.max(0, limit - elapsed)
      if (timeLeft <= 0) clearInterval(timerInterval)
    }
    update()
    timerInterval = setInterval(update, 200)
  }

  async function handleSubmit() {
    if (submitted) return
    const res = await submitGuess({ h: hue, s: sat, l: light })
    if (res.ok) submitted = true
    else error = res.error || 'Submit failed'
  }

  function handleLeave() {
    leaveRoom()
    window.location.href = '/'
  }

  function myResult() {
    if (!results) return null
    return results.find(r => r.playerId === session?.sessionToken)
  }
</script>

<svelte:head>
  <title>Toon Tone – Game</title>
</svelte:head>

<main>
  {#if phase === 'connecting'}
    <p class="loading">Connecting...</p>
  {:else if phase === 'playing' || phase === 'results'}
    <div class="header">
      <h1>Round {round}/{totalRounds}</h1>
      <div class="timer" class:urgent={timeLeft <= 10}>
        {Math.ceil(timeLeft)}s
      </div>
    </div>

    <div class="play-area">
      <div class="image-col">
        {#if imageUrl}
          <div class="mask-wrapper" style="background: {color}">
            <img src={imageUrl} alt="Masked image" />
          </div>
        {/if}
      </div>

      <div class="controls-col">
        <div class="sliders">
          <label>Hue <input type="range" bind:value={hue} min="0" max="360" disabled={submitted} /> <span class="val">{hue}</span></label>
          <label>Saturation <input type="range" bind:value={sat} min="0" max="100" disabled={submitted} /> <span class="val">{sat}%</span></label>
          <label>Lightness <input type="range" bind:value={light} min="0" max="100" disabled={submitted} /> <span class="val">{light}%</span></label>
        </div>
        <div class="swatch" style="background: {color}"><code>{color}</code></div>
        {#if !submitted}
          <button class="submit-btn" onclick={handleSubmit} disabled={phase !== 'playing'}>
            Submit Guess
          </button>
        {:else}
          <p class="submitted-badge">Submitted</p>
        {/if}
        {#if error}
          <p class="error">{error}</p>
        {/if}

        {#if phase === 'results' && results}
          <div class="result-box">
            <p>Correct: <span class="correct-swatch" style="background: {correctHex}"></span> <code>{correctHex}</code></p>
            <div class="result-list">
              {#each results as r}
                <div class="result-row" class:me={r.playerId === session?.sessionToken}>
                  <span>{r.name}</span>
                  <span class="r-score">{r.score}</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    </div>
  {:else if phase === 'over'}
    <div class="game-over">
      <h1>Game Over</h1>
      <div class="podium">
        {#each leaderboard.slice(0, 3) as entry, i}
          <div class="podium-entry" class:gold={i === 0} class:silver={i === 1} class:bronze={i === 2}>
            <span class="rank">{i + 1}</span>
            <span class="p-name">{entry.name}</span>
            <span class="p-score">{Math.round(entry.totalScore)}</span>
          </div>
        {/each}
      </div>
      <button class="leave-btn" onclick={handleLeave}>Back to Lobby</button>
    </div>
  {/if}
</main>

<style>
  main { max-width: 900px; margin: 2rem auto; font-family: system-ui, sans-serif; padding: 0 1rem; }
  .loading { color: #888; text-align: center; }
  .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
  .header h1 { margin: 0; font-size: 1.2rem; }
  .timer { font-size: 1.5rem; font-weight: 700; font-variant-numeric: tabular-nums; }
  .timer.urgent { color: #c00; animation: pulse 0.5s ease-in-out infinite alternate; }
  @keyframes pulse { from { opacity: 0.6; } to { opacity: 1; } }
  .play-area { display: flex; gap: 1.5rem; flex-wrap: wrap; }
  .image-col { flex: 1; min-width: 300px; }
  .mask-wrapper { display: inline-block; border-radius: 8px; overflow: hidden; line-height: 0; width: 100%; }
  .mask-wrapper img { display: block; max-width: 100%; height: auto; pointer-events: none; }
  .controls-col { flex: 0 0 300px; display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem; background: #fafafa; border-radius: 12px; }
  .sliders { display: flex; flex-direction: column; gap: 0.5rem; }
  .sliders label { display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; }
  .sliders label input[type="range"] { flex: 1; }
  .val { min-width: 3.5ch; text-align: right; color: #666; font-variant-numeric: tabular-nums; }
  .swatch { display: flex; align-items: center; justify-content: center; height: 48px; border-radius: 8px; }
  .swatch code { background: rgba(255,255,255,0.7); padding: 0.15rem 0.5rem; border-radius: 4px; font-size: 0.85rem; }
  .submit-btn { padding: 0.65rem; font-size: 1rem; font-weight: 600; background: #0066cc; color: #fff; border: none; border-radius: 8px; cursor: pointer; }
  .submit-btn:disabled { background: #aaa; cursor: default; }
  .submitted-badge { text-align: center; font-weight: 600; color: #155724; background: #d4edda; padding: 0.4rem; border-radius: 6px; }
  .error { color: #721c24; background: #f8d7da; padding: 0.4rem; border-radius: 4px; font-size: 0.85rem; }
  .result-box { margin-top: 0.5rem; }
  .result-box p { margin: 0 0 0.5rem; font-size: 0.85rem; display: flex; align-items: center; gap: 0.4rem; }
  .correct-swatch { display: inline-block; width: 20px; height: 20px; border-radius: 4px; border: 1px solid #ccc; }
  .result-list { display: flex; flex-direction: column; gap: 0.25rem; }
  .result-row { display: flex; justify-content: space-between; padding: 0.3rem 0.5rem; border-radius: 4px; background: #fff; font-size: 0.85rem; }
  .result-row.me { background: #e8f4ff; }
  .r-score { font-weight: 600; }
  .game-over { text-align: center; padding: 2rem 0; }
  .game-over h1 { font-size: 2rem; margin: 0 0 1.5rem; }
  .podium { display: flex; justify-content: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 2rem; }
  .podium-entry { padding: 1rem 1.5rem; border-radius: 12px; background: #f5f5f5; display: flex; flex-direction: column; gap: 0.25rem; min-width: 120px; }
  .podium-entry.gold { background: #fff3cd; }
  .podium-entry.silver { background: #e9ecef; }
  .podium-entry.bronze { background: #fdebd0; }
  .rank { font-size: 1.5rem; font-weight: 700; }
  .p-name { font-size: 1rem; }
  .p-score { font-size: 1.2rem; font-weight: 600; }
  .leave-btn { padding: 0.6rem 1.5rem; font-size: 1rem; border: 1px solid #ccc; background: #fff; border-radius: 8px; cursor: pointer; }
</style>
