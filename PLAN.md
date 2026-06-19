# 📋 Toon Tone — Development Plan

Multiplayer color-guessing game (Pictosaurus-style lobby). Players match cartoon character colors in real-time rounds using HSB sliders, a color wheel, or swatch palettes.

**Status:** Active Development | **Stack:** SvelteKit + Socket.io

---

## ✅ Current Status Summary

| Area               | Status              | Notes                                                                 |
| ------------------ | ------------------- | --------------------------------------------------------------------- |
| **POC**            | ✅ Complete         | Monorepo, SvelteKit + Socket.io server, MaskedImage, HSB sliders      |
| **Image Dev Tool** | ✅ Complete         | Upload, analyze, prepare, refine, save — all 4 endpoints, dev-guarded |
| **Cards Showing**  | ✅ Complete         | `/cards` listing + `/cards/[packId]/[imageId]` with live preview      |
| **Scoring**        | 🟡 Client-side only | HSL-based scoring on card page; no server Delta-E, no multiplayer yet |
| **Phase 2**        | 🟡 Partial          | Only HSB sliders exist — no color wheel, no swatch palette            |
| **Phase 4**        | 🟡 Skeleton         | Socket.io server accepts connections & join-room; no lobby/game logic |
| **Phases 5–9**     | ❌ Not started      | Multiplayer gameplay, results, host controls, polish, deployment      |

---

## Table of Contents

- [📋 Toon Tone — Development Plan](#-toon-tone--development-plan)
  - [Table of Contents](#table-of-contents)
  - [Phase 1 – Project Scaffolding \& Environment Setup](#phase-1--project-scaffolding--environment-setup)
    - [Tasks](#tasks)
    - [Acceptance Criteria](#acceptance-criteria)
  - [Phase 2 – Color Engine \& Three Input Methods (Client-Side)](#phase-2--color-engine--three-input-methods-client-side)
    - [Tasks](#tasks-1)
    - [Acceptance Criteria](#acceptance-criteria-1)
  - [Phase 3 – Image Rendering System](#phase-3--image-rendering-system)
    - [Image Format](#image-format)
    - [Rendering Strategy](#rendering-strategy)
    - [Image Directory Structure](#image-directory-structure)
    - [Data Format](#data-format)
    - [Tasks](#tasks-2)
    - [Acceptance Criteria](#acceptance-criteria-2)
  - [Phase 3.5 – Image Content Admin Tool](#phase-35--image-content-admin-tool)
    - [Image Conversion (sharp)](#image-conversion-sharp)
    - [Workflow](#workflow)
    - [Tasks](#tasks-3)
    - [Acceptance Criteria](#acceptance-criteria-3)
    - [Room State Shape](#room-state-shape)
    - [Tasks](#tasks-4)
    - [Acceptance Criteria](#acceptance-criteria-4)
  - [Phase 5 – Real-Time Gameplay Loop](#phase-5--real-time-gameplay-loop)
    - [Scoring Formula](#scoring-formula)
    - [Tiebreaker](#tiebreaker)
    - [Tasks](#tasks-5)
    - [Acceptance Criteria](#acceptance-criteria-5)
  - [Phase 6 – Results Screen \& Leaderboard](#phase-6--results-screen--leaderboard)
    - [Tasks](#tasks-6)
    - [Acceptance Criteria](#acceptance-criteria-6)
  - [Phase 7 – Host Controls \& Lobby Configuration UI (Frontend)](#phase-7--host-controls--lobby-configuration-ui-frontend)
    - [Tasks](#tasks-7)
    - [Acceptance Criteria](#acceptance-criteria-7)
  - [Phase 8 – Polish, Mobile Responsiveness \& User Experience](#phase-8--polish-mobile-responsiveness--user-experience)
    - [Tasks](#tasks-8)
    - [Acceptance Criteria](#acceptance-criteria-8)
  - [Phase 9 – Testing \& Deployment](#phase-9--testing--deployment)
    - [Tasks](#tasks-9)
    - [Acceptance Criteria](#acceptance-criteria-9)
  - [⚠️ Edge Cases \& Pre-Design Decisions](#️-edge-cases--pre-design-decisions)
  - [📐 Architecture Decisions](#-architecture-decisions)

---

## Phase 1 – Project Scaffolding & Environment Setup

**Goal:** Establish the monorepo (or client/server repos), tooling, and core communication channel.

**Effort:** M | **Depends on:** Nothing

### Tasks

- [x] Initialize a SvelteKit project — done (Svelte 5, adapter-node).
- [x] Create a `packages/server/` directory for the custom Socket.io WebSocket server — done (Node.js, `packages/server/src/index.js`).
- [x] Set up pnpm workspace with `pnpm-workspace.yaml` linking the SvelteKit app and the WS server.
- [x] Set up environment variables (ports `[client: 5173, server: 3001]`, CORS origins) — hardcoded defaults, env vars for override.
- [x] Create `assets/` folder for cartoon JPEGs and pack JSON definitions — done (12 packs + images).
- [x] Install Socket.io on the server and `socket.io-client` on the client — both installed. Color math (HSB↔HSL↔hex) implemented inline on card page.
- [ ] Install `nanoid` with custom alphabet for room codes — needed for Phase 4.
- [ ] Establish a WebSocket heartbeat/ping mechanism to detect disconnects (every 10s ping, 30s timeout) — not implemented yet.
- [ ] Set up ESLint/Prettier and commit hooks — not done.

### Acceptance Criteria

- Backend starts without errors and accepts Socket.io connections.
- Front-end dev server runs and can connect to the backend socket.
- A basic ping/pong between client and server works (logged in console).

---

## Phase 2 – Color Engine & Three Input Methods (Client-Side)

**Goal:** Build a UI module that allows a player to select a colour via HSB sliders, a colour wheel + brightness, and a swatch grid. All methods must converge to a single internal colour representation.

**Effort:** L | **Depends on:** Phase 1

### Tasks

- [ ] Choose a central reactive colour state shape: `{ h: number, s: number, b: number }` (HSB recommended over RGB for intuitive sliders) — **HSB sliders exist on POC & card pages, but no shared composable.**
- [ ] Implement inline color utilities — `hsbToRgb`, `rgbToLab`, `deltaE` (~40 lines). Client only needs HSL↔hex for preview; server does LAB conversion + Delta-E scoring. **HSL↔hex inline on card page; LAB/Delta-E need implementation on server.**
- [ ] Implement a `useColorState()` composable/hook that provides `getColor(format)` and `setColor(h, s, b)` for all controls — **not done (no shared composable).**
- [x] Implement **HSB Sliders**: three range inputs (hue 0–360, sat 0–100, bright 0–100) that update the state — **done (HSL sliders on POC and card pages).**
- [ ] Implement **Colour Wheel + Brightness**: a 2D gradient wheel/pad for hue & saturation, plus a separate brightness slider — **not started.**
- [ ] Implement **Swatch Grid**: a preset palette of colour blocks — **not started.**
- [ ] Ensure all three controls stay in sync — **only sliders exist, nothing to sync.**
- [x] Add a large preview swatch that displays the currently selected colour — **done (on POC page and card page).**
- [ ] Expose final colour as HSL ready for `submit_guess` payload. Server converts to LAB for scoring — **HSL sliders exist; no submit-button plumbing yet.**
- [ ] **Accessibility:** ensure all controls have ARIA labels and work with keyboard input — **not done.**

### Acceptance Criteria

- Moving any HSB slider changes the preview swatch and updates the wheel indicator position.
- Dragging on the colour wheel changes hue & saturation; the sliders move accordingly, and the preview updates.
- Tapping a swatch sets the colour; all controls reflect it.
- The component exposes `getColor()` that returns `{ h, s, l }` ready for `submit_guess`.
- The component accepts an external `inputMode` prop that restricts controls (`'all'`, `'hsb'`, `'wheel'`, `'palette'`).
- All controls are navigable via keyboard and have proper ARIA labels.

---

## Phase 3 – Image Rendering System

**Goal:** Display a cartoon scene with one specific area blanked out (transparent), whose fill colour is driven by the player's current guess. The blanked area acts as a "color-by-numbers" target.

**Effort:** M | **Depends on:** Phase 2

### Image Format

**Chosen format: AVIF with alpha channel.** AVIF supports transparency (like PNG) at roughly half the file size. For any environment where AVIF encoding isn't available, PNG is the fallback — same technique works identically.

File size comparison for a 500×500 cartoon scene:

- JPEG (quality 85): ~80 KB — no alpha, need SVG overlay
- **AVIF (alpha):** ~40 KB — has alpha, simple rendering
- **PNG:** ~120 KB — has alpha, but 3× larger than AVIF

### Rendering Strategy

Each image is pre-edited to make the target area **fully transparent**. The game just stacks a colored background behind it:

```html
<div class="masked-image" style="background: #E8A040">
  <img src="assets/images/core-80s/heman_body.avif" alt="Guess He-Man's body color" />
</div>
```

```
<div style="background: {playerColor}">
  ┌──────────────────────────────┐
  │   <img src="scene.avif">     │
  │   ┌──────────────────┐       │
  │   │                  │       │  ← transparent hole shows background color
  │   │ (transparent)    │       │
  │   │                  │       │
  │   └──────────────────┘       │
  │                              │
  └──────────────────────────────┘
```

That's it. Colour changes = just a Svelte reactive `style:background={color}` binding on the wrapper `<div>`. No canvas, no SVG masks, no overlay compositing.

The images are prepared in an external editor (Photoshop, GIMP, Photopea):

1. Open the cartoon scene
2. Erase / mask out the target area (e.g., He-Man's body)
3. Export as AVIF with alpha channel (`heman_body.avif`)

### Image Directory Structure

```
assets/
├── packs/
│   ├── core-80s.json       (pack definition)
│   └── ...
└── images/
    ├── core-70s/
    │   ├── scooby_body.avif
    │   └── scooby_body_thumb.avif    (optional, 200px for results)
    ├── core-80s/
    │   ├── heman_body.avif
    │   └── ...
    └── ...
```

### Data Format

Each **pack** is a JSON file at `assets/packs/{packId}.json`:

```json
{
  "packId": "core-80s",
  "name": "80s Synth & Toy-Lines",
  "images": [
    {
      "imageId": "heman_body",
      "character": "He-Man",
      "bodyPart": "body",
      "imageFile": "heman_body.avif",
      "targetColorLAB": { "l": 85.3, "a": -5.6, "b": 35.2 },
      "targetColorHex": "#E8A040",
      "difficulty": "medium",
      "hint": "By the power of Grayskull..."
    },
    {
      "imageId": "skeletor_face",
      "character": "Skeletor",
      "bodyPart": "face",
      "imageFile": "skeletor_face.avif",
      "targetColorLAB": { "l": 25.0, "a": 20.0, "b": -15.0 },
      "targetColorHex": "#4A0E4E",
      "difficulty": "easy",
      "hint": "He-Man's nemesis"
    }
  ]
}
```

No `maskPath`, no `viewBox` — the transparency is baked into the image file itself.

**Difficulty tiers:**

| Difficulty | Description                           | Examples                                     |
| ---------- | ------------------------------------- | -------------------------------------------- |
| `easy`     | Iconic, unmistakable color            | Homer's skin `#F9E547`, Shrek's body green   |
| `medium`   | Distinct but multiple shades possible | He-Man's flesh `#E8A040`, Sailor Moon's hair |
| `hard`     | Subtle, easy to miss by a few shades  | Batman's gray suit, Goku's orange gi         |

### Tasks

- [x] Prepare image files — **9 packs with cards defined; some avif images exist in `assets/images/` (evangelion, coraje, hey-arnold).**
- [x] Write pack JSON files (`assets/packs/{packId}.json`) defining each card — **12 pack JSON files exist.**
- [x] Implement a `<MaskedImage>` component — **done (`MaskedImage.svelte`).**
- [x] Add `pointer-events: none` to the `<img>` — **done.**
- [ ] Preload round images via `<link rel="preload">` when the round is announced — **not started.**
- [ ] When image is blank (before first colour pick by player), show a dashed border overlay + light gray fill as the default background (`#E0E0E0`) — **not done (default color is `#e0e0e0` but no dashed border).**

### Acceptance Criteria

- When a round starts, the image loads and the blank area shows a dashed outline with light gray fill.
- As the player changes colour via any input method, the blank area's colour updates instantly — only `style:background` is re-bound.
- The rest of the image remains fully opaque and unchanged.
- Missing image file shows a placeholder ("image not found").
- The component scales responsively: `max-width: 100%; height: auto` on the `<img>`.

---

## Phase 3.5 – Image Content Admin Tool

**Goal:** Upload pre-cut images (PNG with alpha, JPEG, or AVIF), preview how they'll look in-game, sample the target color, and auto-generate the pack JSON entry.

**Effort:** S | **Depends on:** Phase 3

### Image Conversion (sharp)

We use `sharp` (Node.js) server-side to convert any uploaded format to AVIF with alpha:

- **PNG with alpha** → AVIF with alpha preserved, ~3× smaller
- **JPEG** → AVIF (no alpha — uploader must ensure transparency is already baked in)
- **AVIF in** → passed through as-is

Sharp runs in the SvelteKit `POST /admin/save-card` endpoint. No client-side conversion needed.

```js
// POST /admin/save-card
import sharp from 'sharp';

const avifBuffer = await sharp(inputBuffer).avif({ quality: 85 }).toBuffer();

await writeFile(`assets/images/${packId}/${imageId}.avif`, avifBuffer);
```

### Workflow

```
Upload PNG/JPEG → Sharp converts to AVIF → Preview with color picker → Fill metadata → Save
```

The image is already edited to have a transparent hole (prepared in GIMP/Photoshop). The admin tool is just for rapid metadata entry and validation — sharp handles the format conversion transparently.

### Tasks

- [x] Build a card uploader at `/dev/image-tool`:
  - File picker for any image format
  - **Preview panel** with live color swatch
  - **Color picker** with hex input + click-to-sample from posterized analysis
  - Metadata form: `imageId`, `character`, `bodyPart`, `difficulty`, `hint`
  - Pack selector dropdown (populated from `assets/packs/`)
- [x] On save, generate the JSON entry and update the pack file — **done via `POST /dev/image-tool/save` (dev-only).**
- [x] Copy the uploaded AVIF to `assets/images/{packId}/{imageFile}` — **done.**
- [x] Output confirmation on screen — **done (success/error messages).**

### Acceptance Criteria

- Upload an AVIF, fill in 3 fields, pick a color, click save → card is playable immediately.
- Preview updates in real time as you adjust the colour.
- Saved pack JSON matches the schema exactly.
- Route is only accessible in dev mode (`/admin/new-card` returns 404 in production).

**Goal:** Allow a host to create a room, set configurable settings, and let players join before the game starts. Players authenticate via session tokens for seamless reconnection.

**Effort:** XL | **Depends on:** Phase 1

### Room State Shape

```typescript
interface Player {
  id: string;           // crypto.randomUUID() session token
  socketId: string;     // current socket ID (changes on reconnect)
  name: string;
  score: number;
  submitted: boolean;   // has submitted a guess this round
  currentGuessLAB: { l: number, a: number, b: number } | null;
  offline: boolean;
  joinedAt: number;     // timestamp for host migration tiebreaker
}

interface RoomState {
  roomId: string;       // 6-char nanoid
  password: string | null;
  hostId: string;       // session token of host
  players: Map<string, Player>;
  maxPlayers: number;   // default 8, max 12
  settings: RoomSettings;
  gameState: 'lobby' | 'voting' | 'playing' | 'results' | 'finished';
  roundQueue: string[]; // image IDs from chosen collection
  currentRound: number;
  roundStartTime: number | null;
}

interface RoomSettings {
  roundCount: number;       // 1–20, default 8
  timePerRound: number;     // 30 / 45 / 60 / 90s
  inputMode: 'all' | 'hsb' | 'wheel' | 'palette';
  collection: string;       // packId
  votingEnabled: boolean;   // if true, players vote on collection
}
```

### Tasks

- [ ] Install `nanoid` with custom alphabet (`'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'`). Generate 6-char room codes.
- [ ] Server stores rooms in-memory: `Map<string, RoomState>`.
- [ ] Implement Socket.io event handlers:
  - `create_room`:
    - Generate 6-char nanoid room code (retry on collision).
    - Generate `crypto.randomUUID()` session token for host.
    - Create `RoomState` with host as first player.
    - Return `{ roomId, sessionToken }`.
  - `join_room` with `{ roomId, password?, name? }`:
    - Validate: room exists → password correct → not full (≤maxPlayers) → game not started.
    - Generate session token for joiner. Add to room.
    - Broadcast `player_joined` to room.
    - Return `join_success` with `sessionToken`.
  - `reauthenticate` with `{ roomId, sessionToken }`:
    - Find player by token in room. Reassign `socketId`, mark `offline = false`.
    - Sync current state: room settings, player list, round data (if playing).
    - Return `reconnect_ok` with full state snapshot.
  - `player_left` / explicit leave: remove player from room. If host, migrate host. If last player, delete room after grace period.
  - `disconnect`: mark player `offline = true`. If host, migrate host. Broadcast `player_offline`.
  - `update_settings` (host only): update `RoomState.settings`, broadcast to all.
  - `ready_toggle` (non-host): toggle ready state, broadcast.
  - `start_game` (host only): validate settings, if `votingEnabled` → transition to `voting` phase; else → start game directly.
  - `vote_collection`: submit vote during voting phase; server tallies, announces result when all voted or timer expires.
- [ ] **Host migration:** on host disconnect, transfer host to the player with earliest `joinedAt`. Broadcast `host_migrated`.
- [ ] **Settings locking:** once `gameState !== 'lobby'`, reject `update_settings` and `join_room`.
- [ ] **Room cleanup:** delete rooms with no online players after 5-minute grace period. Periodic sweep every 60s.

### Acceptance Criteria

- Host creates room, receives 6-char code + session token.
- Another client joins with code (and optional password); gets own token.
- Wrong password / room full / game started → `join_error`.
- On page refresh, client auto-reconnects via `reauthenticate` with stored token — no name re-entry.
- Host changes settings; all clients see updates in real time.
- Players toggle ready; host sees ready count.
- Voting phase works: all players select a collection, winner is used for game.
- Game starts → no new joins accepted.
- Host disconnect transfers host role to next player.
- Disconnected player appears greyed out; reconnection restores them fully.
- Room with no players is cleaned up after grace period.

---

## Phase 5 – Gameplay Loop (Submit Mechanic)

**Goal:** Run the full round lifecycle: show masked image, players adjust locally and submit one guess, server scores via Delta-E on timer expiry, reveal results, advance.

**Effort:** XL | **Depends on:** Phase 3 + Phase 4

### Guessing Model

- Players adjust colour **locally** only — no data sent during adjustment.
- A **Submit** button locks in the guess. One submission per player per round.
- No streaming, no 500ms updates. Network usage: 1 message per player per round.

### Scoring Formula

Delta-E (CIE76) between target LAB and guessed LAB:

```
score = Math.max(0, Math.round((100 - deltaE * 8) * 100) / 100)
```

**Rationale:** Most cartoon character colors have Delta-E distances of 0–12 from the true value. Multiplying by 8 spreads this across the 0–100 range. A perfect match (Delta-E < 1) scores >92. A poor match (Delta-E > 12.5) scores 0.

**Server-side only:** The target color in LAB is **never sent to clients**. Clients submit their guess as HSL; server converts to LAB and scores internally.

### Tiebreaker

If two players end the round with the same score, the player who **submitted earliest** (by server timestamp) wins. This prevents last-second submission gaming.

### Tasks

- [ ] Server loads collection manifest from `assets/packs/` on startup. Cache in memory.
- [ ] On `start_game` (or after voting resolves), server shuffles images from chosen collection, picks `roundCount` entries as `roundQueue`.
- [ ] Implement `startRound(roomId)`:
  - Pick next image from queue. Store target LAB on server only.
  - Reset all players: `submitted = false`, `currentGuessLAB = null`.
  - Emit `round_start` to room: `{ imageUrl, timeLimit, inputMode, serverTimestamp, round }`.
  - Start server timer (`setTimeout` for `timeLimit`).
- [ ] Handle `submit_guess` with `{ color: { h, s, l } }`:
  - Validate: player hasn't submitted yet, round is active.
  - Convert HSL → LAB using server-side inline utilities.
  - Store `currentGuessLAB` and mark `submitted = true`.
  - Emit `player_submitted` (boolean only, no color data) to room so UI shows lock icon.
- [ ] **Timer expiry** triggers `endRound(roomId)`:
  - For each player: if `submitted`, compute Delta-E between their `currentGuessLAB` and the secret target LAB → 0–100 score. If not submitted, score = 0.
  - Resolve ties by earliest submission timestamp.
  - Update cumulative scores.
  - Emit `round_result`: `{ correctColorHex, results: [{ name, submitted, guessedColorHex, score }], leaderboard }`.
- [ ] After 8-second result display:
  - If more rounds → emit `next_round`, call `startRound`.
  - Else → emit `game_over` with final standings.
- [ ] **Countdown:** Clients compute remaining time from `serverTimestamp + timeLimit - Date.now()`. No server ticks. Pulses at <10s.
- [ ] **AFK / disconnect mid-round:** If disconnected at round end and no `currentGuessLAB`, score = 0. If reconnected before timer expires and not yet submitted, can still submit.
- [ ] **Activity indicator:** Players who have submitted appear with a checkmark to others (no color data).

### Acceptance Criteria

- Rounds run sequentially; all players see the same masked image with their own live colour preview.
- Submit button locks after click; other players see "submitted" (no colour leaked).
- On timer expiry, results reveal the correct colour alongside each player's guess, Delta-E score, and leaderboard.
- Secret answer is **never** sent to clients before `round_result`.
- Ties resolved by earliest submission timestamp.
- Scores accumulate correctly across rounds.
- Final round ends with `game_over` showing winner.
- Disconnected players who reconnect can still submit if timer hasn't expired.
- Players who never submit get 0.

---

## Phase 6 – Results Screen & Leaderboard

**Goal:** Display post-round and final results in an engaging, clear manner.

**Effort:** M | **Depends on:** Phase 5

**Status:** ❌ Not started

### Tasks

- [ ] **`RoundResult` overlay:**
  - Show the full-colour image (masked area filled with correct color).
  - List of players with guessed colour swatch, Delta-E score, and accuracy bar.
  - Top 3 highlighted on a mini leaderboard.
  - Own score emphasised.
- [ ] **`GameOver` screen:**
  - Podium with 1st/2nd/3rd.
  - Confetti animation.
  - "Play Again" (returns to lobby with same settings) and "New Room" buttons.
- [ ] **Transition handling:** round results → 8s pause → next round; or → final results.
- [ ] **Animate** score changes, swatch reveals, leaderboard shifts.
- [ ] **Round history:** scrollable log of all completed rounds (image thumbnail, correct colour, each player's score).
- [ ] **Share results:** generate read-only results snapshot.

### Acceptance Criteria

- After each round, all players see correct colour + sorted guesses with scores.
- Leaderboard updates correctly; top 3 visually distinct.
- Final screen shows podium with winner, scores, "Play Again" (same settings) and "New Room" (fresh lobby).
- Round history accessible during and after the game.

---

## Phase 7 – Host Controls & Lobby Configuration UI (Frontend)

**Goal:** Provide a host dashboard to set room parameters before the game starts. This is the **frontend counterpart** to Phase 4's backend event handling.

**Effort:** M | **Depends on:** Phase 2 + Phase 4

**Status:** ❌ Not started

### Tasks

- [ ] Build a settings panel (host-only) with inputs for:
  - Number of rounds (slider, range 1–20, default 8).
  - Time per round (dropdown: 30, 45, 60, 90s).
  - Allowed input mode (radio buttons: All, HSB sliders, Colour wheel, Palette grid).
  - Collection / image pack selection (dropdown populated from pack list).
  - **Enable Voting** toggle — when on, players vote on collection during a voting phase instead of host picking.
- [ ] Emit `update_settings` from host to server; server broadcasts to room.
- [ ] Lock settings once game starts (greyed out + "locked" badge).
- [ ] Display current settings in the lobby for all players (read-only).
- [ ] Show room code prominently in the lobby with a "Copy" button. Shareable URL via `?room=CODE`.

### Acceptance Criteria

- Host can change settings; all players see the new values instantly.
- Settings are visually locked when the game begins.
- The game uses these settings to configure rounds, timer, and allowed inputs.
- Non-host players see settings as read-only labels.
- Room code is displayed with a "Copy" button.

---

## Phase 8 – Polish, Mobile Responsiveness & User Experience

**Goal:** Make the game feel smooth, responsive, and visually appealing on both desktop and mobile browsers.

**Effort:** L | **Depends on:** Phase 6 + Phase 7

**Status:** ❌ Not started

### Tasks

- [ ] Ensure colour controls work well on touch devices (sliders, wheel drag, swatch tap).
- [ ] Add subtle animations: colour preview transitions, countdown timer (pulses when <10s), score bar fills.
- [ ] Handle mobile viewport – stack image and controls vertically; ensure touch targets are at least 44x44px.
- [ ] Add sound effects: tick-tock timer (last 10s), correct colour reveal, final win jingle. Toggleable mute button.
- [ ] Show player status indicators (connected, disconnected, inactive/AFK).
- [ ] Implement spectator mode for late joiners (read-only view of the current round).
- [ ] **Loading & error states:** skeleton loaders for images, error boundary for crashes, offline detection banner.

### Acceptance Criteria

- All three colour input methods are usable on a mobile phone (touch drag, tap).
- Countdown timer is clearly visible and pulses when under 10 seconds.
- UI adapts to different screen sizes without breaking layout.
- No console errors; smooth 60fps colour updates.
- Disconnecting player shows a "left the game" message; their score remains on leaderboard.
- Sound effects play and can be muted.

---

## Phase 9 – Testing & Deployment

**Goal:** Validate the full loop and deploy to a staging/production environment.

**Effort:** L | **Depends on:** Phase 5 (for integration tests)

**Status:** ❌ Not started

**Tools:** Vitest (unit) + Playwright (E2E) + GitHub Actions (CI/CD)

### Tasks

- [ ] Write unit tests for scoring function (Delta-E calculation, score mapping, tiebreaker).
- [ ] Write integration tests for room creation, joining, and round progression using simulated sockets.
- [ ] Write E2E tests (Playwright): full game loop in a browser with 2+ simulated players.
- [ ] Test edge cases: host disconnects (migration), player joins mid-round (spectator), max capacity.
- [ ] Perform load testing with 10+ concurrent rooms (verify Socket.io scaling).
- [ ] Set up CI/CD pipeline (GitHub Actions) — run lint, typecheck, unit + integration tests on push.
- [ ] Build SvelteKit with `adapter-node` and deploy both FE + WS server to a Node-friendly host (Railway, Render, Fly.io).
- [ ] Ensure environment variables are properly set for production (CORS, asset URLs, WebSocket endpoint).
- [ ] **Performance budget:** Lighthouse score ≥ 85 for mobile, initial load < 3s.

### Acceptance Criteria

- Scoring tests pass for known colour pairs (Delta-E < 1 → score > 90, Delta-E > 12.5 → score 0).
- Automated tests pass: a mock player can join, guess, and receive scores.
- E2E test completes a 3-round game with 2 simulated players without errors.
- Game works correctly in a real browser with multiple tabs/devices as different players.
- Production URL is accessible; a full game can be played by remote users.
- Lighthouse score ≥ 85 on mobile.

---

## ⚠️ Edge Cases & Pre-Design Decisions

These are finalised and apply across all phases.

| # | Edge Case | Handling |
|---|-----------|----------|
| 1 | **Duplicate nicknames** | Allowed; display with suffix like "Alice (2)". |
| 2 | **Room capacity** | Hard limit of 12. Full room returns `join_error`. |
| 3 | **Wrong password** | Server returns `join_error` with message; client shows error. |
| 4 | **Late joiners** | Not allowed after game starts. Client shows "game in progress". Spectator mode is a stretch goal. |
| 5 | **Host disconnect** | Host role transfers to player with earliest `joinedAt`. If no players remain, room deleted after 5-minute grace. |
| 6 | **Player disconnect mid-round** | Player marked `offline`, score/submission preserved. If reconnected before timer expiry and not yet submitted, can still submit. If never reconnected, score = 0. |
| 7 | **Reconnection with invalid token** | Client redirected to join screen. |
| 8 | **Page refresh during game** | Session token in `sessionStorage` survives refresh; `reauthenticate` restores full state. |
| 9 | **Submission after disconnect** | If player submitted but socket was offline, submission is persisted on server. On reconnect, UI is told submission was received. |
| 10 | **Collection voting tie** | Host breaks the tie (or random selection if host doesn't choose within 10s). |
| 11 | **Timer sync** | Server sends absolute `serverTimestamp` with `round_start`. Clients compute local countdown as `serverTimestamp + timeLimit - Date.now()`. No server ticks needed. |
| 12 | **Last-second submission** | Timer is server-authoritative — submissions after server timer expiry are rejected (grace of 500ms for network lag). |
| 13 | **Room code collision** | nanoid retries on collision (theoretical but handled). |

---

## 📐 Architecture Decisions

| Decision                | Choice                                                   | Rationale                                                                  |
| ----------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------- |
| Color space             | HSL for UI, LAB for scoring                              | HSL is intuitive for sliders; LAB is perceptually uniform for Delta-E      |
| Color library           | None (inline utilities, ~40 lines)                       | HSL↔RGB↔LAB formulas are standard; no external dep needed                  |
| Delta-E standard        | CIE76 (ΔE)                                               | 1-line Euclidean distance in LAB space                                     |
| Guessing model          | Submit button (1 guess/round, no streaming)              | Minimal network use, no flooding, simpler server logic                     |
| Session identity        | `crypto.randomUUID()` session token in `sessionStorage`  | Survives page refresh and browser restart; no auth system needed           |
| Room codes              | nanoid, 6 chars, custom alphabet (no 0/O/1/I/L)         | Short, human-friendly, ~900M combinations                                  |
| Max players             | 8 default (12 hard cap)                                  | Keeps rounds fast and readable on mobile                                   |
| Host migration          | Auto-assign to earliest-joined player                    | Simplest fair approach                                                     |
| Timer sync              | Server sends absolute timestamp; client computes locally | No drift from tick messages; works through brief disconnects               |
| Frontend framework      | SvelteKit (adapter-node)                                 | Full-stack with SSR, file-based routing, one deployment                    |
| Backend runtime         | Node.js + Socket.io (separate server :3001)              | Persistent WebSocket connections alongside SvelteKit :5173                 |
| Monorepo tool           | pnpm workspaces                                          | Fast, strict dependency isolation                                          |
| Image conversion        | sharp                                                    | Server-side AVIF encoding with alpha preservation; PNG→AVIF ~3× smaller    |
