<div align="center">

# 🔴🟡 CONNECT FOUR GAME 🟡🔴

### Drop your discs. Set your traps. Connect 4 before your opponent does!

![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=fff)
![GSAP](https://img.shields.io/badge/GSAP-Animations-88CE02?style=for-the-badge&logo=greensock&logoColor=000)
![Vitest](https://img.shields.io/badge/Vitest-24%20Tests-6E9F18?style=for-the-badge&logo=vitest&logoColor=fff)

<br />

<img src="docs/screenshots/gameplay-cpu.png" alt="Connect Four — VS CPU (HARD) gameplay" width="820" />

</div>

---

## 📸 Screenshots

| Main Menu & CPU Difficulty | Victory — 4 in a Row! |
| :---: | :---: |
| ![Main Menu](docs/screenshots/menu.png) | ![Victory Screen](docs/screenshots/win.png) |

---

## 🎮 Choose Your Arena

### 🤖 VS CPU — Duel the AI
Challenge the built-in AI across three difficulty levels:
- 🟢 **EASY** — laid-back warm-up; the bot occasionally misses threats and plays casually.
- 🟡 **MEDIUM** — tactical rival; blocks your threes, takes immediate wins, and looks ahead.
- 🔥 **HARD** — ruthless strategist powered by **Minimax + Alpha-Beta pruning**, fighting for center control and setting double traps.

### 👥 VS PLAYER — Classic Head-to-Head
Play against a friend on the same device with a 30-second turn timer, alternating first movers each round, and a live scoreboard.

---

## 🕹️ How to Play

| Action | Mouse / Touch | Keyboard |
| :--- | :--- | :--- |
| Pick a column | Hover over a column | `←` / `→` |
| Drop a disc | Click a column | `Enter` / `Space` or keys `1`–`7` |
| Pause / close rules | **MENU** button | `Esc` |

> 💡 **Quick rules:** Red goes first in the opening round. Alternate turns dropping one disc at a time. The first player to line up **4 discs in a row** — vertically, horizontally, or diagonally — wins! If the 7×6 board fills up with no winner, the game ends in a draw. The starter of the previous round goes second in the next one.

---

<details>
<summary><strong>🛠️ For developers</strong></summary>

### Stack & Dependencies

- **UI:** React 19, TypeScript, CSS Modules
- **State:** Zustand 5
- **Animations:** GSAP 3
- **Audio:** Web Audio API (zero external audio files)
- **Tooling:** Vite 8, ESLint 10, Vitest + Testing Library (`jsdom`)
- **External services:** none — runs 100% client-side in the browser.

### Configuration

| Variable | Purpose | Required | Default | Example |
|----------|---------|----------|---------|---------|
| `VITE_STATIC_BASE_URL` | Base URL for Vite static assets | No | `/` | `https://cdn.example.com/connect-four/` |

### Local Development & Scripts

```bash
# Install dependencies
npm ci

# Start dev server
npm run dev

# Run unit & integration tests (Vitest)
npm test

# Run tests in watch mode
npm run test:watch

# Lint codebase
npm run lint

# Type-check & production build
npm run build

# Preview production bundle
npm run preview
```

### Project Architecture

```text
src/
├── main.tsx                        # React entrypoint
├── app/                            # Root App component & screen routing
├── entities/
│   └── game/
│       ├── index.ts                # Public game entity API
│       └── model/
│           ├── types.ts            # Board, mode, difficulty & status types
│           ├── constants.ts        # 7×6 board dimensions, timer & delays
│           ├── board.ts            # Pure immutable board, win & draw engine
│           ├── ai.ts               # CPU AI (Easy / Medium / Hard, Minimax + Alpha-Beta)
│           ├── useGameStore.ts     # Zustand store, turn timer & CPU turn loop
│           └── *.test.ts           # Engine, AI & store unit tests
├── pages/
│   ├── Menu/                       # Main menu, mode & CPU difficulty picker
│   ├── Rules/                      # Game rules screen
│   └── Game/
│       ├── Game.tsx                # Match orchestration, keyboard & audio
│       ├── Game.test.tsx           # UI integration tests
│       └── components/
│           ├── GameHeader/         # Header, logo, mode badge, mute & restart
│           ├── GameBoard/          # Board, GSAP drop physics, marker & ghost preview
│           ├── PlayerScoreCard/    # Player score cards & score animations
│           ├── GameStatusCard/     # Turn timer, CPU indicator, win & draw banners
│           └── PauseModal/         # Pause modal dialog
├── shared/
│   ├── composables/                # Hooks (useWindowSize)
│   ├── constants/                  # Responsive breakpoints
│   ├── lib/sound.ts                # Web Audio API sound synthesizer
│   └── ui/                         # Shared UI components, styles, fonts & SVG assets
└── test/setup.ts                   # Testing Library + jest-dom setup
```

### Testing

24 automated tests (`npm test`):
- `board.test.ts` — disc drops, immutability, vertical/horizontal/diagonal wins, 5+ in a row, draw detection on move 42, and win priority on move 42.
- `ai.test.ts` — immediate wins, threat blocking, center preference on Hard, avoiding full columns, and returning `null` on a full board.
- `useGameStore.test.ts` — PvP and PvCPU flows, input locking during CPU turns, pause/resume timer & CPU scheduling, turn timeout, starter alternation, and state reset.
- `Game.test.tsx` — UI integration tests for menu, VS CPU flow, draw banner (`NO MOVES LEFT / DRAW`), and pause modal via `MENU` / `Esc`.

### Branches & Releases

- `dev` — active development branch.
- `main` — **always mirrors the latest release** (updated alongside each release tag and GitHub Release).

### Credits

Design system and visual assets are based on the [Frontend Mentor — Connect Four Game](https://www.frontendmentor.io) challenge.

</details>
