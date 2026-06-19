# MULTIPLAYER.md — Multiplayer Plan & Architecture

_After incorporating the critical architecture review and the “confirm and submit” colour‑guess mechanic, this document is the definitive execution blueprint for turning your single‑player POC into a real‑time, private‑room multiplayer game._

---

## 1. Pre‑Design Decisions & Edge Cases (Finalised)

- **Player identity:** No authentication. A unique UUID session token is assigned on first join and stored in `sessionStorage`. Reconnections use this token, not a nickname retype.
- **Room security:** Optional password set by the host, stored as plaintext (adequate for casual play). The password is never shown again after creation; the host shares it manually.
- **Colour guessing:**
  - Players adjust colour via sliders/wheel/palette _locally_ without sending anything to the server.
  - A **Submit** button locks in the guess. Only one submission per player per round.
  - When the round timer expires, any player who hasn’t submitted gets a score of 0 (or their last submitted guess if we allow resubmission? No – one submission only; if none, 0).
  - This eliminates network flooding entirely.
- **Score tracking:** Cumulative scores per player, stored in‑memory in the room object. Not persisted long‑term.
- **Reconnections:** Players who disconnect can automatically rejoin using their session token, no manual nickname typing. They resume exactly where they left off – if the round is still active, they can still submit (if they haven’t already). If the game has ended, they see the final results.
- **Host privileges:** Host configures room settings before the game starts. Settings are locked once the game begins.
- **Collection selection:** The host can either choose a collection directly or enable a voting phase where all players pick from available collections.
- **Multiple collections:** The server holds a manifest of collections (image packs).

### Edge Cases Handled

- **Disconnect mid‑round:** Player’s score and submission status are preserved. If they reconnect and haven’t submitted, they can still submit before the timer expires.
- **Host disconnect:** If host leaves, the host role transfers to the next online player. If no players remain, room is cleaned up after a short grace period.
- **Late joiners:** Not allowed after game starts; they receive a “game in progress” message. (Spectator mode is a stretch goal.)
- **Room capacity:** Hard limit (12). Full room returns an error.
- **Duplicate nicknames:** Allowed; display with a suffix like “Alice (2)”.
- **Timer synchronisation:** Server sends absolute start timestamp; clients compute local countdown independently to avoid drift.
- **Collection voting tie:** Host breaks the tie, or random selection.
- **Password mismatch:** Clear error `join_error`.
- **Submission after disconnect:** If a player submits but the socket is disconnected, the submission is queued; upon reconnection it is confirmed.

---

## 2. Phased Implementation Plan (with Submit Mechanic)

### Phase 1 – Server Foundation & Socket.io Setup

**Goal:** Minimal Node.js + Express + Socket.io server that serves the frontend.

#### Tasks

- Initiate backend project with Socket.io.
- Serve static POC frontend (or connect via proxy).
- Test basic socket connection and disconnection logging.
- Set up environment config.

#### Acceptance Criteria

- Client connects and logs socket ID.
- Ping/pong works.

---

### Phase 2 – Room Management (Create, Join, Password, Session Tokens)

**Goal:** Players create private rooms with optional password; others join with a room code and password. Session tokens are issued for seamless reconnection.

#### Tasks

- Build room data structure: `{ id, password, hostId, players: [{ id, socketId, name, sessionToken, score, currentGuess, submitted, offline }], settings, gameState }`.
- On `create_room`:
  - Generate a readable 4‑character room code (e.g., `ABCD`) using `nanoid` with excluded ambiguous characters.
  - Generate a unique `sessionToken` for the host, store it, and send it back with the room code.
- On `join_room`:
  - Validate room existence, password (if any), capacity, and game not started.
  - On success, generate a `sessionToken` for the new player, add them, broadcast updated player list.
  - Return `join_success` with `sessionToken`.
- Handle `disconnect`: mark player as `offline`, but keep their data. If no online players after a grace period, delete room.
- Allow a reconnecting socket to use `reauthenticate` event with `{ roomId, sessionToken }`. If valid, reassign socket, mark online, and sync current state.
- If a player leaves intentionally (UI “Leave” button), remove them from room entirely.

#### Acceptance Criteria

- Host creates room, receives code and session token.
- Another client joins with code + password, receives its own token.
- Wrong password / room full / game started returns error.
- On page refresh, client automatically reconnects using token (no name entry) and rejoins room.
- Disconnected player appears greyed out; reconnection restores them.

---

### Phase 3 – Lobby & Host Settings (with Collection Voting)

**Goal:** Pre‑game lobby where players can see who’s in, toggle ready, and host configures the game.

#### Tasks

- Build lobby UI:
  - Room code display + copy link button (`?room=ABCD`).
  - Player list with ready status.
  - Host‑only settings panel:
    - Number of rounds (1–20, default 8).
    - Time per round (30s, 45s, 60s, 90s).
    - Input mode (All / HSB Sliders / Colour Wheel / Palette).
    - Collection: dropdown, plus a “Enable Voting” toggle.
  - If voting enabled, when host clicks “Start Game”, transition to a voting phase where all players select a collection. After a countdown, the most‑voted collection wins.
  - Non‑host players see a Ready button.
  - Host’s “Start Game” button (active when all ready, or force start).
- Emit `update_settings` from host to server; broadcast to all.
- Emit `vote_collection` during voting; server tallies and announces result.

#### Acceptance Criteria

- Host settings changes visible to all in real time.
- Voting works: all players select, winner displayed, host can confirm.
- Ready toggles update player list.
- Game starts only when host triggers, and all clients transition to round screen.

---

### Phase 4 – Game Loop with Submit Button (Secure, No Streaming)

**Goal:** Round lifecycle where players see the image, adjust colour locally, then **submit** their guess. Server computes Delta‑E scores after timer expires (or after all submitted, if using an early‑end rule – we keep timer fixed for simplicity).

#### Tasks

- Server loads collection manifest (image packs with zones).
- On `game_started`:
  - Shuffle images from chosen collection, pick `roundCount` entries.
  - Initialise player scores.
  - Start first round.
- `startRound(roomId)` function:
  - Pick image + zone. Store the **secret answer** in LAB on server (never sent to clients).
  - Emit `round_start` to room with:
    - `imageUrl`
    - `zoneTargetColors` (the original pixel colors to be replaced, for recoloring – **not** the answer)
    - `maskElementId` (if using SVG mask)
    - `timeLimit`
    - `inputMode`
    - `serverTimestamp` (absolute time for local countdown)
  - Start server‑side timer.
  - Reset all players’ `submitted = false`, `currentGuess = null`.
- **During the round:**
  - Each player adjusts colour purely locally. The preview updates immediately on the masked area.
  - When they click **Submit**, the client sends `submit_guess` with `{ color: {h,s,b} }`.
  - Server validates: if not already submitted, store the LAB of the guess, mark `submitted = true`, and broadcast to the room _only_ that the player has submitted (no color data). The submit button becomes disabled.
  - If a player disconnects before submitting, they can still submit after reconnection if timer hasn’t expired.
- **Round end (timer expiry):**
  - For each player who submitted, compute Delta‑E between their stored LAB and the secret LAB.
  - Convert Delta‑E to a 0–100% score (e.g., `score = max(0, 100 - deltaE * 8)`).
  - Players who didn’t submit get 0.
  - Update cumulative scores.
  - Emit `round_result` to all: `{ correctColorHEX, results: [{name, submitted, guessedColorHEX, score}], leaderboard }`.
- **After 8‑second result display:**
  - If more rounds, emit `next_round` then `startRound`.
  - Else emit `game_over` with final standings.
- **Local countdown:** Clients calculate time left using `serverTimestamp` and their own clock to show timer; no server‑pushed ticks needed.

#### Acceptance Criteria

- All players see the same masked image; only their own colour is shown on the masked area.
- Submit button locks after click; other players see “submitted” indicator (without colour).
- When timer hits 0, results screen reveals the correct colour and all players’ guesses.
- Scores are accurate and cumulative across rounds.
- The secret answer is never exposed to clients before `round_result`.
- Disconnected players who reconnect can still submit if timer hasn’t expired.

---

### Phase 5 – Reconnection & Resilience (Token‑Based, Zero User Intervention)

**Goal:** Players automatically rejoin after network loss without re‑entering anything, preserving game state.

#### Tasks

- On first successful join, client stores `sessionToken` in `sessionStorage`.
- On socket connect, if `sessionToken` and `roomId` exist in storage, automatically emit `reauthenticate`.
- Server on `reauthenticate`:
  - Find player by token in room.
  - If found and round is active, send a `reconnect_state` payload: current image/zone data, time remaining (based on server timer), submission status, and if they already submitted, the server confirms the submission so the UI locks.
  - If game is over, send `game_over` data.
- If token invalid (e.g., player left room), prompt for manual join again.
- Handle host reconnection: host role persists if they reconnect; if not, it was already transferred.

#### Acceptance Criteria

- Player disconnects mid‑round; browser refreshes; they are automatically back in the game with slider position restored (if they hadn’t submitted) and countdown correct.
- No duplicate player entries appear.
- Submission status is accurately restored.

---

### Phase 6 – Results, Leaderboard & Post‑Game Flow

**Goal:** Polished round‑end and game‑over screens.

#### Tasks

- `RoundResult` overlay: full‑color image, correct color swatch, list of players with guessed color swatches and scores.
- Leaderboard animation, top 3 highlighted.
- `GameOver` screen: podium, confetti, winner, buttons: “Play Again” (returns to lobby with same settings) or “New Room”.
- Host can restart from game‑over using same settings.

#### Acceptance Criteria

- After each round, results display automatically.
- Final screen shows winner and options to replay.

---

### Phase 7 – Polish & Deployment

**Goal:** Smooth UX and production readiness.

#### Tasks

- Mobile‑responsive layout for all controls.
- Timer visual with pulsing.
- Sound effects (optional).
- Spectator mode (stretch).
- Room cleanup cron (idle >1 hour).
- CI/CD and deploy.

#### Acceptance Criteria

- Works on mobile browsers.
- Multiple concurrent rooms without lag.
- Production URL playable by remote users.

---

## 3. Tech‑Stack Shortcuts

- **Scoring:** `colord` or `chroma-js` for easy LAB conversion and `chroma.deltaE()`.
- **Room codes:** `nanoid` with custom alphabet to produce 4‑character codes:
  ```js
  import { customAlphabet } from 'nanoid';
  const generateRoomCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 4);
  ```
- **Session tokens:** `crypto.randomUUID()` on the server.
- **Client‑side colour engine:** Reuse your existing POC module, just connect Submit button to socket emit.
