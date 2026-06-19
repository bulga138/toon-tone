# 💾 Toon Tone — Winamp-Inspired Skin Themes

UI color themes designed to match the cartoon collections in [COLLECTION.md](./COLLECTION.md). Each theme maps to an era and transforms the game UI via CSS custom properties, just like Winamp skin swaps.

---

## Table of Contents

- [💾 Toon Tone — Winamp-Inspired Skin Themes](#-toon-tone--winamp-inspired-skin-themes)
  - [Table of Contents](#table-of-contents)
    - [1. `synth-80s` — 80s Synth \& Toy-Lines Theme](#1-synth-80s--80s-synth--toy-lines-theme)
    - [2. `nick-90s` — 90s Slime \& Creator Theme](#2-nick-90s--90s-slime--creator-theme)
    - [3. `anime-90s` — 90s Anime Cel Theme](#3-anime-90s--90s-anime-cel-theme)
    - [4. `y2k-00s` — 00s Y2K \& Flash Theme](#4-y2k-00s--00s-y2k--flash-theme)
  - [📊 Theme-to-Collection Mapping](#-theme-to-collection-mapping)
  - [💻 Technical Implementation (CSS Variables)](#-technical-implementation-css-variables)
    - [Adding a New Theme](#adding-a-new-theme)

---

### 1. `synth-80s` — 80s Synth & Toy-Lines Theme

- **The Vibe:** Neon-noir arcade machine cabinet. Dark mode by default, but with electric accents.
- **UI Color Palette:**
  - _Background:_ Deep Onyx / Matte Charcoal (`#121214`)
  - _Borders & Lines:_ Neon Cyan (`#00F0FF`) or Hot Magenta (`#FF007F`)
  - _Buttons:_ Glossy black with bright glow text effects.
- **Fonts/Details:** Sharp, blocky, sci-fi geometric fonts (`'Orbitron', monospace`). Grid lines over panels like a radar screen.
- **Used by:** `core-80s`, `anime-80s`

### 2. `nick-90s` — 90s Slime & Creator Theme

- **The Vibe:** Early Nickelodeon meets _Rugrats_ title card. Chaos, chunky borders, and asymmetrical shapes.
- **UI Color Palette:**
  - _Background:_ Bright Pastel Purple (`#8A4FFF`) or Teal (`#00C9A7`)
  - _Accents:_ Splatters of Toxic Slime Green (`#39FF14`) or Tangerine (`#FF7A00`)
  - _Borders:_ Thick, irregular black strokes (`3px solid #000`) like a comic book strip.
- **Fonts/Details:** Bubbled or slightly jagged, hand-drawn typography (`'Fredoka One', sans-serif`).
- **Used by:** `core-90s`

### 3. `anime-90s` — 90s Anime Cel Theme

- **The Vibe:** Vaporwave aesthetics mixed with retro Japanese desktop operating systems.
- **UI Color Palette:**
  - _Background:_ Soft Lavender (`#E3DFFD`) or Sky Blue (`#D2E9E9`)
  - _Accents:_ Muted Coral (`#FF8B8B`) or Sunset Yellow (`#FFF2CC`)
  - _Panels:_ Windows with slight gradients, frosted glass drop shadows, and delicate thin borders.
- **Fonts/Details:** Clean, lightweight serif or pixelated monospaced fonts.
- **Used by:** `anime-90s`

### 4. `y2k-00s` — 00s Y2K & Flash Theme

- **The Vibe:** Frutiger Aero era. High gloss, jelly buttons, metallic frames, and translucent tech.
- **UI Color Palette:**
  - _Background:_ Pure Ice White (`#FAFAFA`) or Aluminum Silver (`#E0E0E0`)
  - _Accents:_ Vibrant Electric Blue (`#007BFF`) or Acid Yellow (`#DFFF00`)
  - _Buttons:_ Skeuomorphic pills with a heavy radial highlight gradient to make them look like shiny, touchable plastic.
- **Fonts/Details:** Futurist, ultra-rounded sans-serif fonts.
- **Used by:** `core-00s`, `anime-00s`

---

## 📊 Theme-to-Collection Mapping

| Theme ID     | Theme Name            | Applies To                                             |
| ------------ | --------------------- | ------------------------------------------------------ |
| `synth-80s`  | 80s Synth & Toy-Lines | `core-80s`, `anime-80s`                                |
| `nick-90s`   | 90s Slime & Creator   | `core-90s`                                             |
| `anime-90s`  | 90s Anime Cel         | `anime-90s`                                            |
| `y2k-00s`    | 00s Y2K & Flash       | `core-00s`, `anime-00s`                                |
| _(fallback)_ | Default light theme   | `core-70s`, `core-10s`, `anime-10s`, all novelty packs |

Collections without a dedicated theme (`core-70s`, `core-10s`, `anime-10s`, novelty packs) use the default `:root` fallback variables. Create new theme entries as needed — see the CSS pattern below.

---

## 💻 Technical Implementation (CSS Variables)

To make it act like Winamp, define a core set of semantic CSS variables on your root element. When the collection changes, update a data attribute on the body tag (e.g., `<body data-theme="anime-90s">`) to automatically swap all values.

```css
/* 1. Default fallback / Global mapping */
:root {
  --bg-primary: #ffffff;
  --panel-bg: #f5f5f5;
  --accent-color: #007bff;
  --border-style: 1px solid #ddd;
  --ui-font: 'Inter', sans-serif;
}

/* 2. 80s Cyber/Synth Theme */
body[data-theme='synth-80s'] {
  --bg-primary: #0a0a0c;
  --panel-bg: #16161a;
  --accent-color: #ff007f;
  --border-style: 2px solid #00f0ff;
  --ui-font: 'Orbitron', monospace;
  box-shadow: 0 0 15px rgba(0, 240, 255, 0.2);
}

/* 3. 90s Cartoon Splatter Theme */
body[data-theme='nick-90s'] {
  --bg-primary: #8a4fff;
  --panel-bg: #fff;
  --accent-color: #39ff14;
  --border-style: 4px solid #000000;
  --ui-font: 'Comic Sans MS', 'Fredoka One', sans-serif;
}

/* 4. 90s Anime Cel Theme */
body[data-theme='anime-90s'] {
  --bg-primary: #e3dffd;
  --panel-bg: #ffffff;
  --accent-color: #ff8b8b;
  --border-style: 1px solid #c4a4e8;
  --ui-font: 'IBM Plex Mono', 'Noto Serif JP', serif;
}

/* 5. 00s Y2K / Frutiger Aero Theme */
body[data-theme='y2k-00s'] {
  --bg-primary: #fafafa;
  --panel-bg: #e0e0e0;
  --accent-color: #007bff;
  --border-style: 2px solid #007bff;
  --ui-font: 'Nunito', 'Varela Round', sans-serif;
  box-shadow: inset 0 0 30px rgba(0, 123, 255, 0.1);
}
```

Whenever the game initializes a room, your client-side router or state manager just needs to fire off one line of code:

```js
document.body.setAttribute('data-theme', activeCollection.themeId);
```

### Adding a New Theme

1. Pick a unique `data-theme` ID (e.g., `core-70s`).
2. Add a CSS block following the pattern above.
3. Register the mapping in the [Theme-to-Collection table](#-theme-to-collection-mapping) and in `COLLECTION.md`.
4. The theme activates automatically when a room selects its matching pack.
