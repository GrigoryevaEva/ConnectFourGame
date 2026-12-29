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

### Deployment (`update.sh`)

`update.sh` updates the repository to an explicitly verified branch and commit, builds the production bundle inside an ephemeral `node:24-bookworm` Docker container (`docker run --rm`), verifies the generated `dist/` output, and swaps it into place with rollback support.

#### Server Requirements

- **Bash** (`#!/usr/bin/env bash`), **Git**, and **Docker** (CLI + access to the running Docker daemon).
- **No Node.js or npm on the host** — dependencies (`npm ci --include=dev`) and the production build (`npm run build`) run strictly inside a disposable container with only the build files exported from the verified commit.
- Existing web server configured to serve static files from `dist/`.
- Optional: set `VITE_STATIC_BASE_URL` in the environment if the app is served under a non-root base path.

#### Obtaining the Full Commit Hash (Manual Run)

Before running manually, resolve the full commit hash of the target branch on `origin`:

```bash
target_branch="main"
target_commit="$(git ls-remote origin "refs/heads/${target_branch}" | awk '{print $1}')"
echo "$target_commit"
```

#### Running the Update

Both `--branch` and `--commit` (full 40-char SHA-1 or 64-char SHA-256 hash) are mandatory:

```bash
./update.sh --branch "$target_branch" --commit "$target_commit"
```

#### Verifying the Result

1. Confirm `./update.sh` exits with code `0` and prints `✓ Update finished successfully`.
2. Verify the checked-out branch and commit:
   ```bash
   git branch --show-current
   git rev-parse HEAD
   ```
3. Verify `dist/index.html` and the referenced `dist/assets/*` JS/CSS files exist, then check the live URL served by your web server.

#### First-Time Migration from an Untracked `update.sh`

If the server already has an untracked local `update.sh` in the repository root, Git will refuse to overwrite it during the first update. Migrate safely in two steps:

1. Move the untracked `update.sh` **outside** the repository working tree:
   ```bash
   mv update.sh /tmp/connect-four-update.sh.legacy
   ```
2. Fetch and verify the target commit, fast-forward to install the tracked `update.sh`, and run it:
   ```bash
   target_branch="main"
   target_commit="<full-commit-hash>"

   git fetch --no-tags origin "refs/heads/${target_branch}"
   test "$(git rev-parse FETCH_HEAD^{commit})" = "$target_commit"
   git merge --ff-only "$target_commit"

   ./update.sh --branch "$target_branch" --commit "$target_commit"
   ```

### Branches & Releases

- `dev` — active development branch.
- `main` — **always mirrors the latest release** (updated alongside each release tag and GitHub Release).

### Credits

Design system and visual assets are based on the [Frontend Mentor — Connect Four Game](https://www.frontendmentor.io) challenge.

</details>
