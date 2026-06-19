import { Server } from 'socket.io'
import { customAlphabet } from 'nanoid'
import crypto from 'node:crypto'

const PORT = parseInt(process.env.SERVER_PORT || '3001')
const ROOM_CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const generateRoomCode = customAlphabet(ROOM_CODE_ALPHA, 6)
const MAX_PLAYERS = 12
const CLEANUP_GRACE_MS = 5 * 60 * 1000
const CLEANUP_INTERVAL_MS = 60 * 1000

const rooms = new Map()
const lastActivity = new Map()

function hslToRgb(h, s, l) {
  s /= 100; l /= 100
  const a = s * Math.min(l, 1 - l)
  const f = (n, k = (n + h / 30) % 12) => l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
  return [f(0), f(8), f(4)]
}

function rgbToXyz(r, g, b) {
  const p = (c) => {
    c /= 255
    return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92
  }
  r = p(r); g = p(g); b = p(b)
  return [
    r * 0.4124564 + g * 0.3575761 + b * 0.1804375,
    r * 0.2126729 + g * 0.7151522 + b * 0.0721750,
    r * 0.0193339 + g * 0.1191920 + b * 0.9503041
  ]
}

function xyzToLab(x, y, z) {
  const refX = 0.95047, refY = 1, refZ = 1.08883
  const f = (c) => c > 0.008856 ? c ** (1 / 3) : (7.787 * c) + (16 / 116)
  return [
    116 * f(y / refY) - 16,
    500 * (f(x / refX) - f(y / refY)),
    200 * (f(y / refY) - f(z / refZ))
  ]
}

function hslToLab(h, s, l) {
  const [r, g, b] = hslToRgb(h, s, l)
  const [x, y, z] = rgbToXyz(r, g, b)
  return xyzToLab(x, y, z)
}

function deltaE(lab1, lab2) {
  const dl = lab1[0] - lab2[0]
  const da = lab1[1] - lab2[1]
  const db = lab1[2] - lab2[2]
  return Math.sqrt(dl * dl + da * da + db * db)
}

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(c => Math.round(c).toString(16).padStart(2, '0')).join('')
}

function scoreFromDeltaE(de) {
  return Math.max(0, Math.round((100 - de * 8) * 100) / 100)
}

function defaultSettings() {
  return {
    roundCount: 8,
    timePerRound: 60,
    inputMode: 'all',
    collection: '',
    votingEnabled: false
  }
}

function createPlayer(name, socketId) {
  return {
    id: crypto.randomUUID(),
    socketId,
    name,
    score: 0,
    submitted: false,
    currentGuessLAB: null,
    submittedAt: null,
    offline: false,
    ready: false,
    joinedAt: Date.now()
  }
}

function createRoom(socket, password) {
  let roomId
  do { roomId = generateRoomCode() } while (rooms.has(roomId))
  const player = createPlayer('Host', socket.id)
  const room = {
    roomId,
    password: password || null,
    hostId: player.id,
    players: new Map([[player.id, player]]),
    maxPlayers: MAX_PLAYERS,
    settings: defaultSettings(),
    gameState: 'lobby',
    roundQueue: [],
    currentRound: 0,
    roundStartTime: null,
    votes: null,
    collectionsCache: []
  }
  rooms.set(roomId, room)
  lastActivity.set(roomId, Date.now())
  socket.join(roomId)
  return { roomId, player, room }
}

function broadcastRoomState(room) {
  const players = [...room.players.values()].map(p => ({
    id: p.id, name: p.name, score: p.score, offline: p.offline, submitted: p.submitted, ready: p.ready, joinedAt: p.joinedAt
  }))
  const hostId = room.hostId
  io.to(room.roomId).emit('room_state', { roomId: room.roomId, players, hostId, settings: room.settings, gameState: room.gameState, currentRound: room.currentRound })
}

function endRoundTimed(room) {
  if (room.gameState !== 'playing') return
  room.gameState = 'results'
  const results = []
  for (const p of room.players.values()) {
    if (p.submitted && p.currentGuessLAB) {
      results.push({ playerId: p.id, name: p.name, score: scoreFromDeltaE(deltaE(p.currentGuessLAB, [room.currentTargetLAB[0], room.currentTargetLAB[1], room.currentTargetLAB[2]])), guessedHex: '#' + [...rgbToHex(...(function labToRgb(l, a, b) {
        const refY = (l + 16) / 116
        const refX = a / 500 + refY
        const refZ = refY - b / 200
        const f = (c) => {
          const c3 = c ** 3
          return c3 > 0.008856 ? c3 : (c - 16 / 116) / 7.787
        }
        const x = f(refX) * 0.95047, y = f(refY) * 1, z = f(refZ) * 1.08883
        const p = (c) => {
          c = Math.max(0, Math.min(1, c))
          return c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : c * 12.92
        }
        return [p(x * 3.2404542 + y * -1.5371385 + z * -0.4985314) * 255, p(x * -0.9692660 + y * 1.8760108 + z * 0.0415560) * 255, p(x * 0.0556434 + y * -0.2040259 + z * 1.0572252) * 255]
      })(...p.currentGuessLAB)).map(c => Math.round(c))].join('') } )
    } else {
      results.push({ playerId: p.id, name: p.name, score: 0, guessedHex: null })
    }
  }
  results.sort((a, b) => b.score - a.score || (a.submittedAt || 0) - (b.submittedAt || 0))
  let cumulative = {}
  for (const r of results) {
    cumulative[r.playerId] = (cumulative[r.playerId] || 0) + r.score
  }
  const correctLab = room.currentTargetLAB
  const correctRgb = labToRgbInternal(correctLab[0], correctLab[1], correctLab[2])
  const correctHex = rgbToHex(correctRgb[0], correctRgb[1], correctRgb[2])
  io.to(room.roomId).emit('round_result', {
    round: room.currentRound,
    correctColorHex: correctHex,
    results,
    leaderboard: [...room.players.values()].map(p => ({ playerId: p.id, name: p.name, totalScore: (cumulative[p.id] || 0) + p.score })).sort((a, b) => b.totalScore - a.totalScore)
  })
  setTimeout(() => {
    if (room.currentRound >= room.roundQueue.length) {
      room.gameState = 'finished'
      io.to(room.roomId).emit('game_over', { leaderboard: [...room.players.values()].map(p => ({ playerId: p.id, name: p.name, totalScore: p.score })).sort((a, b) => b.totalScore - a.totalScore) })
    } else {
      room.gameState = 'playing'
      startRound(room)
    }
  }, 8000)
}

function labToRgbInternal(l, a, b) {
  const refY = (l + 16) / 116
  const refX = a / 500 + refY
  const refZ = refY - b / 200
  const f = (c) => {
    const c3 = c ** 3
    return c3 > 0.008856 ? c3 : (c - 16 / 116) / 7.787
  }
  const x = f(refX) * 0.95047, y = f(refY) * 1, z = f(refZ) * 1.08883
  const p = (c) => {
    c = Math.max(0, Math.min(1, c))
    return c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : c * 12.92
  }
  return [
    Math.round(p(x * 3.2404542 + y * -1.5371385 + z * -0.4985314) * 255),
    Math.round(p(x * -0.9692660 + y * 1.8760108 + z * 0.0415560) * 255),
    Math.round(p(x * 0.0556434 + y * -0.2040259 + z * 1.0572252) * 255)
  ]
}

function startRound(room) {
  room.currentRound++
  room.roundStartTime = Date.now()
  const image = room.roundQueue[room.currentRound - 1]
  for (const p of room.players.values()) {
    p.submitted = false
    p.currentGuessLAB = null
    p.submittedAt = null
  }
  io.to(room.roomId).emit('round_start', {
    round: room.currentRound,
    totalRounds: room.roundQueue.length,
    imageUrl: image.imageUrl,
    timeLimit: room.settings.timePerRound,
    inputMode: room.settings.inputMode,
    serverTimestamp: Date.now(),
    imageId: image.imageId
  })
  room._roundTimer = setTimeout(() => endRoundTimed(room), room.settings.timePerRound * 1000)
}

function migrateHost(room) {
  const online = [...room.players.values()].filter(p => !p.offline && p.id !== room.hostId)
  if (online.length === 0) return
  online.sort((a, b) => a.joinedAt - b.joinedAt)
  room.hostId = online[0].id
  io.to(room.roomId).emit('host_migrated', { hostId: room.hostId })
}

function cleanupRooms() {
  const now = Date.now()
  for (const [roomId, room] of rooms) {
    if (room.gameState === 'finished') {
      const lastAct = lastActivity.get(roomId) || 0
      if (now - lastAct > CLEANUP_GRACE_MS) {
        rooms.delete(roomId)
        lastActivity.delete(roomId)
      }
    }
    const hasOnline = [...room.players.values()].some(p => !p.offline)
    if (!hasOnline) {
      const lastAct = lastActivity.get(roomId) || 0
      if (now - lastAct > CLEANUP_GRACE_MS) {
        rooms.delete(roomId)
        lastActivity.delete(roomId)
      }
    }
  }
}

const io = new Server(PORT, {
  cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }
})

setInterval(cleanupRooms, CLEANUP_INTERVAL_MS)

io.on('connection', (socket) => {
  console.log(`[connect] ${socket.id}`)

  socket.on('create_room', ({ password }, ack) => {
    try {
      const { roomId, player, room } = createRoom(socket, password)
      ack({ ok: true, roomId, sessionToken: player.id, hostId: player.id })
    } catch (e) {
      ack({ ok: false, error: e.message })
    }
  })

  socket.on('join_room', ({ roomId, password, name }, ack) => {
    try {
      const room = rooms.get(roomId)
      if (!room) return ack({ ok: false, error: 'Room not found' })
      if (room.password && room.password !== password) return ack({ ok: false, error: 'Wrong password' })
      if (room.gameState !== 'lobby') return ack({ ok: false, error: 'Game already started' })
      if (room.players.size >= room.maxPlayers) return ack({ ok: false, error: 'Room is full' })
      if (!name || !name.trim()) return ack({ ok: false, error: 'Name is required' })
      const player = createPlayer(name.trim(), socket.id)
      room.players.set(player.id, player)
      socket.join(roomId)
      lastActivity.set(roomId, Date.now())
      broadcastRoomState(room)
      ack({ ok: true, roomId, sessionToken: player.id, hostId: room.hostId })
    } catch (e) {
      ack({ ok: false, error: e.message })
    }
  })

  socket.on('reauthenticate', ({ roomId, sessionToken }, ack) => {
    try {
      const room = rooms.get(roomId)
      if (!room) return ack({ ok: false, error: 'Room not found' })
      const player = room.players.get(sessionToken)
      if (!player) return ack({ ok: false, error: 'Invalid session' })
      player.socketId = socket.id
      player.offline = false
      socket.join(roomId)
      lastActivity.set(roomId, Date.now())
      broadcastRoomState(room)
      const state = {
        gameState: room.gameState,
        settings: room.settings,
        currentRound: room.currentRound,
        totalRounds: room.roundQueue.length,
        submitted: player.submitted,
        hostId: room.hostId
      }
      if (room.gameState === 'playing' && room.currentRound > 0 && room.roundStartTime) {
        const image = room.roundQueue[room.currentRound - 1]
        if (image) {
          state.roundState = {
            round: room.currentRound,
            imageUrl: image.imageUrl,
            timeLimit: room.settings.timePerRound,
            inputMode: room.settings.inputMode,
            serverTimestamp: room.roundStartTime,
            imageId: image.imageId
          }
        }
      }
      ack({ ok: true, state })
    } catch (e) {
      ack({ ok: false, error: e.message })
    }
  })

  socket.on('submit_guess', ({ roomId, color }, ack) => {
    try {
      const room = rooms.get(roomId)
      if (!room) return ack({ ok: false, error: 'Room not found' })
      if (room.gameState !== 'playing') return ack({ ok: false, error: 'Not in a round' })
      const player = [...room.players.values()].find(p => p.socketId === socket.id)
      if (!player) return ack({ ok: false, error: 'Not in room' })
      if (player.submitted) return ack({ ok: false, error: 'Already submitted' })
      player.currentGuessLAB = hslToLab(color.h, color.s, color.l)
      player.submitted = true
      player.submittedAt = Date.now()
      socket.to(roomId).emit('player_submitted', { playerId: player.id })
      ack({ ok: true })
    } catch (e) {
      ack({ ok: false, error: e.message })
    }
  })

  socket.on('update_settings', ({ roomId, settings }, ack) => {
    if (typeof ack !== 'function') ack = () => {}
    try {
      const room = rooms.get(roomId)
      if (!room) return ack({ ok: false, error: 'Room not found' })
      const player = [...room.players.values()].find(p => p.socketId === socket.id)
      if (!player || player.id !== room.hostId) return ack({ ok: false, error: 'Only host can change settings' })
      if (room.gameState !== 'lobby') return ack({ ok: false, error: 'Cannot change settings after game starts' })
      if (settings.roundCount != null) room.settings.roundCount = Math.max(1, Math.min(20, settings.roundCount))
      if (settings.timePerRound != null) room.settings.timePerRound = [30, 45, 60, 90].includes(settings.timePerRound) ? settings.timePerRound : room.settings.timePerRound
      if (settings.inputMode) room.settings.inputMode = settings.inputMode
      if (settings.collection != null) room.settings.collection = settings.collection
      if (settings.votingEnabled != null) room.settings.votingEnabled = settings.votingEnabled
      lastActivity.set(roomId, Date.now())
      broadcastRoomState(room)
      ack({ ok: true })
    } catch (e) {
      ack({ ok: false, error: e.message })
    }
  })

  socket.on('ready_toggle', ({ roomId }, ack) => {
    if (typeof ack !== 'function') ack = () => {}
    try {
      const room = rooms.get(roomId)
      if (!room) return ack({ ok: false, error: 'Room not found' })
      if (room.gameState !== 'lobby') return ack({ ok: false, error: 'Game already started' })
      const player = [...room.players.values()].find(p => p.socketId === socket.id)
      if (!player) return ack({ ok: false, error: 'Not in room' })
      if (player.id === room.hostId) return ack({ ok: false, error: 'Host cannot ready up' })
      player.ready = !player.ready
      broadcastRoomState(room)
      ack({ ok: true, ready: player.ready })
    } catch (e) {
      ack({ ok: false, error: e.message })
    }
  })

  socket.on('start_game', async ({ roomId }, ack) => {
    try {
      const room = rooms.get(roomId)
      if (!room) return ack({ ok: false, error: 'Room not found' })
      const player = [...room.players.values()].find(p => p.socketId === socket.id)
      if (!player || player.id !== room.hostId) return ack({ ok: false, error: 'Only host can start' })
      if (room.gameState !== 'lobby') return ack({ ok: false, error: 'Game already started' })
      if (!room.settings.collection) return ack({ ok: false, error: 'No collection selected' })
      try {
        const packsRes = await fetch(room.settings.collection.startsWith('http') ? room.settings.collection : `${process.env.ASSETS_BASE || 'http://localhost:5173'}/api/packs`)
        if (packsRes.ok) {
          const packs = await packsRes.json()
          room.collectionsCache = packs
        }
      } catch {}
      const pack = room.collectionsCache.find(p => p.packId === room.settings.collection)
      if (!pack || !pack.images || pack.images.length === 0) return ack({ ok: false, error: 'Collection has no images' })
      const shuffled = [...pack.images].sort(() => Math.random() - 0.5)
      room.roundQueue = shuffled.slice(0, Math.min(room.settings.roundCount, shuffled.length)).map(img => ({
        imageId: img.imageId,
        imageUrl: `/assets/images/${room.settings.collection}/${img.imageFile}`,
        targetLAB: [img.targetColorLAB?.l ?? 50, img.targetColorLAB?.a ?? 0, img.targetColorLAB?.b ?? 0]
      }))
      room.currentRound = 0
      room.gameState = 'playing'
      for (const p of room.players.values()) {
        p.score = 0
        p.submitted = false
        p.currentGuessLAB = null
        p.ready = false
      }
      io.to(roomId).emit('game_started', { totalRounds: room.roundQueue.length })
      ack({ ok: true })
      startRound(room)
    } catch (e) {
      ack({ ok: false, error: e.message })
    }
  })

  socket.on('disconnect', () => {
    let disconnectedPlayerId = null
    let roomIds = []
    for (const [roomId, room] of rooms) {
      for (const [pid, p] of room.players) {
        if (p.socketId === socket.id) {
          p.offline = true
          disconnectedPlayerId = pid
          roomIds.push(roomId)
          if (pid === room.hostId) migrateHost(room)
          broadcastRoomState(room)
          break
        }
      }
    }
    console.log(`[disconnect] ${socket.id}${disconnectedPlayerId ? ` player=${disconnectedPlayerId}` : ''}`)
  })

  socket.on('leave_room', ({ roomId }) => {
    const room = rooms.get(roomId)
    if (!room) return
    for (const [pid, p] of room.players) {
      if (p.socketId === socket.id) {
        room.players.delete(pid)
        socket.leave(roomId)
        if (pid === room.hostId) migrateHost(room)
        if (room.players.size === 0) {
          rooms.delete(roomId)
          lastActivity.delete(roomId)
        } else {
          broadcastRoomState(room)
        }
        break
      }
    }
  })

  socket.on('get_room_state', ({ roomId }, ack) => {
    const room = rooms.get(roomId)
    if (!room) return ack({ ok: false, error: 'Room not found' })
    const players = [...room.players.values()].map(p => ({
      id: p.id, name: p.name, score: p.score, offline: p.offline, submitted: p.submitted, ready: p.ready, joinedAt: p.joinedAt
    }))
    ack({ ok: true, roomId: room.roomId, players, hostId: room.hostId, settings: room.settings, gameState: room.gameState, currentRound: room.currentRound })
  })
})

console.log(`Socket.io server listening on :${PORT}`)
