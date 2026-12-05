# Sequence: Daily Ordering Puzzle

Arrange six items in the correct order based on a daily prompt. Three attempts. Live at [sequence.noodlegames.co](https://sequence.noodlegames.co), part of the [NoodleGames](https://noodlegames.co) suite.

## How to play

A prompt is shown at the top, for example *"Order these US cities by population, smallest to largest."* Drag the six items into order, then lock in your answer.

- 🟩 Green = correct position, 🟥 Red = wrong position
- **3 attempts** per puzzle
- New puzzle every day at **midnight US Eastern**

After the puzzle ends you can share an emoji grid of your attempts (no spoilers). Once you've finished any NoodleGame today, a **Share all completed** button in the footer shares every game you've solved today in one message.

Wins can be posted to a daily top 3 leaderboard (score = attempt, tiebreak = solve time).

## Development

```bash
npm install
npm run dev       # local dev server
npm test          # unit + puzzle data tests (Vitest)
npm run build     # production build to dist/
npm run preview   # serve the build locally
npm run deploy    # build and publish dist/ to GitHub Pages
```

The leaderboard and play history need Supabase keys in `.env` (see `.env.example`). Without them the game still works; those features are simply off.

## Puzzles

`src/data/puzzles.json` is keyed by date (`YYYY-MM-DD`), one entry per day from **2026-05-12** (#1) through **2027-03-31** (#324). Each entry has a `prompt`, the six `items`, the correct `answer` order, and a `hint` label. Puzzles are hand-written; there are no generation scripts. `src/__tests__/puzzles.test.js` checks every date is present and well formed.

## Project structure

```
src/
  App.jsx                 layout, header, footer, modals, end-of-game effects
  hooks/useGameState.js   game state + localStorage persistence
  hooks/useStats.js       stats, streaks, history (localStorage)
  utils/game.js           pure logic: date key, puzzle number, scoring, share text, stats
  utils/shareAll.js       suite-wide "Share all" (shared cookie, same file in every game)
  utils/leaderboard.js    suite-wide leaderboard client (same file in every game)
  utils/leaderboardScore.js  Sequence's leaderboard scoring
  lib/                    Supabase client, auth, play history
  components/             UI pieces (CSS Modules)
  data/puzzles.json       daily puzzles
  __tests__/              Vitest tests
```

Stack: React 19, Vite, CSS Modules, @dnd-kit, Supabase, GitHub Pages.
