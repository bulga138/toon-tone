import { io } from 'socket.io-client'

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001'
const SESSION_KEY = 'tt_session'

let socket = null
let listeners = new Map()

function getStoredSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

function storeSession(data) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(data))
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY)
}

function connect() {
  if (socket?.connected) return socket
  socket = io(SERVER_URL)
  socket.on('connect', () => {
    const session = getStoredSession()
    if (session) {
      socket.emit('reauthenticate', { roomId: session.roomId, sessionToken: session.sessionToken }, (res) => {
        if (res.ok) {
          emit('reconnected', res.state)
        } else {
          clearSession()
          emit('session_expired')
        }
      })
    }
    emit('connected')
  })
  socket.on('disconnect', () => emit('disconnected'))
  socket.on('room_state', (data) => emit('room_state', data))
  socket.on('host_migrated', (data) => emit('host_migrated', data))
  socket.on('player_submitted', (data) => emit('player_submitted', data))
  socket.on('game_started', (data) => emit('game_started', data))
  socket.on('round_start', (data) => emit('round_start', data))
  socket.on('round_result', (data) => emit('round_result', data))
  socket.on('game_over', (data) => emit('game_over', data))
  return socket
}

function on(event, fn) {
  if (!listeners.has(event)) listeners.set(event, new Set())
  listeners.get(event).add(fn)
  return () => listeners.get(event)?.delete(fn)
}

function emit(event, data) {
  for (const fn of listeners.get(event) || []) fn(data)
}

function createRoom(password = '') {
  return new Promise((resolve) => {
    const s = connect()
    s.emit('create_room', { password }, (res) => {
      if (res.ok) {
        storeSession({ roomId: res.roomId, sessionToken: res.sessionToken })
      }
      resolve(res)
    })
  })
}

function joinRoom(roomId, name, password = '') {
  return new Promise((resolve) => {
    const s = connect()
    s.emit('join_room', { roomId, name, password }, (res) => {
      if (res.ok) {
        storeSession({ roomId: res.roomId, sessionToken: res.sessionToken })
      }
      resolve(res)
    })
  })
}

function leaveRoom() {
  const session = getStoredSession()
  if (socket && session) {
    socket.emit('leave_room', { roomId: session.roomId })
  }
  clearSession()
}

function updateSettings(settings) {
  const session = getStoredSession()
  if (socket && session) socket.emit('update_settings', { roomId: session.roomId, settings })
}

function toggleReady() {
  const session = getStoredSession()
  if (socket && session) socket.emit('ready_toggle', { roomId: session.roomId })
}

function startGame() {
  const session = getStoredSession()
  if (socket && session) {
    return new Promise((resolve) => {
      socket.emit('start_game', { roomId: session.roomId }, resolve)
    })
  }
  return Promise.resolve({ ok: false, error: 'Not connected' })
}

function submitGuess(color) {
  const session = getStoredSession()
  if (socket && session) {
    return new Promise((resolve) => {
      socket.emit('submit_guess', { roomId: session.roomId, color }, resolve)
    })
  }
  return Promise.resolve({ ok: false, error: 'Not connected' })
}

function getRoomState() {
  const session = getStoredSession()
  if (socket && session) {
    return new Promise((resolve) => {
      socket.emit('get_room_state', { roomId: session.roomId }, resolve)
    })
  }
  return Promise.resolve({ ok: false, error: 'Not connected' })
}

export {
  connect, on, createRoom, joinRoom, leaveRoom,
  updateSettings, toggleReady, startGame, submitGuess, getRoomState,
  getStoredSession, clearSession
}
