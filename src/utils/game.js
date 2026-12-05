// Pure game logic, kept free of React and storage so it can be unit tested.

export const MAX_ATTEMPTS = 3;
export const EPOCH = '2026-05-12';
const DAY_MS = 86400000;

// Puzzles roll over at midnight US Eastern, regardless of the player's zone.
export function getTodayKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
}

const ET_PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hourCycle: 'h23',
  year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric',
});

// How far ET wall-clock time is ahead of UTC at instant `ms` (negative).
function etOffsetMs(ms) {
  const p = Object.fromEntries(ET_PARTS.formatToParts(new Date(ms)).map(({ type, value }) => [type, +value]));
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wall - Math.floor(ms / 1000) * 1000;
}

// Milliseconds until the next puzzle (midnight America/New_York), for any
// viewer time zone. ET midnight is never inside a DST gap (US shifts at 2am).
export function msUntilNextEtMidnight(now = new Date()) {
  const nowMs = now.getTime();
  const [y, m, d] = getTodayKey(now).split('-').map(Number);
  const midnightAsUtc = Date.UTC(y, m - 1, d + 1);
  const next = midnightAsUtc - etOffsetMs(midnightAsUtc - etOffsetMs(nowMs));
  return next - nowMs;
}

// #1 is EPOCH. Both keys parse as UTC midnight, so the difference is exact.
export function getPuzzleNumber(dateKey) {
  return Math.floor((new Date(dateKey) - new Date(EPOCH)) / DAY_MS) + 1;
}

function shuffleArray(arr, random) {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Shuffles the items, never handing the player an already solved board.
export function shuffleUnsolved(items, answer, random = Math.random) {
  let shuffled;
  do {
    shuffled = shuffleArray(items, random);
  } while (shuffled.every((item, i) => item === answer[i]));
  return shuffled;
}

export function scoreGuess(guess, answer) {
  return guess.map((item, i) => (item === answer[i] ? 'correct' : 'wrong'));
}

export function isSolved(result) {
  return result.every((r) => r === 'correct');
}

export function buildShareText({ puzzleNumber, attempts, attemptNumber, won }) {
  const lines = attempts.map((attempt) =>
    attempt.map((r) => (r === 'correct' ? '🟩' : '🟥')).join('')
  );
  const result = won ? `${attemptNumber}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;
  return `Sequence #${puzzleNumber} ${result}\n\n${lines.join('\n')}`;
}

const STATUSES = ['playing', 'won', 'lost'];

// Parses the saved game blob. Returns null (start fresh) if it is missing,
// corrupt, from another day, or not shaped like a saved game.
export function parseSavedState(raw, dateKey) {
  try {
    const saved = JSON.parse(raw);
    if (saved?.dateKey !== dateKey) return null;
    if (!Array.isArray(saved.items) || !Array.isArray(saved.attempts)) return null;
    if (!Number.isInteger(saved.attemptNumber) || !STATUSES.includes(saved.gameStatus)) return null;
    return saved;
  } catch {
    return null;
  }
}

// Starting state for a day: the saved game if there is one, else a fresh
// shuffled board. Always a full state so a midnight rollover leaves nothing
// from the previous day behind.
export function buildInitialState(puzzle, saved, random = Math.random) {
  if (saved) {
    return {
      items: saved.items,
      attempts: saved.attempts,
      guessOrders: saved.guessOrders || [],
      attemptNumber: saved.attemptNumber,
      gameStatus: saved.gameStatus,
      feedback: saved.feedback ?? null,
      showFeedback: saved.gameStatus !== 'playing',
      elapsedSecondsAtWin: saved.elapsedSecondsAtWin ?? null,
    };
  }
  return {
    items: puzzle ? shuffleUnsolved(puzzle.items, puzzle.answer, random) : [],
    attempts: [],
    guessOrders: [],
    attemptNumber: 0,
    gameStatus: 'playing',
    feedback: null,
    showFeedback: false,
    elapsedSecondsAtWin: null,
  };
}

// End-of-game side effects (stats, history, share-all cookie, leaderboard
// auto-open) run once per day: a reload restores a finished game whose
// result is already in history, so they are skipped.
export function shouldRecordResult(gameStatus, history, dateKey) {
  return (gameStatus === 'won' || gameStatus === 'lost') && !history?.[dateKey];
}

export function getDefaultStats() {
  return {
    gamesPlayed: 0,
    gamesWon: 0,
    currentStreak: 0,
    maxStreak: 0,
    distribution: { 1: 0, 2: 0, 3: 0 },
    lastPlayedDate: null,
    lastCompletedDate: null,
  };
}

export function isConsecutiveDay(dateA, dateB) {
  if (!dateA || !dateB) return false;
  const diff = Math.abs(new Date(dateB) - new Date(dateA));
  return diff >= DAY_MS && diff < 2 * DAY_MS;
}

// Returns the next stats object, or `prev` unchanged if this date was
// already recorded (the end-of-game effect re-fires on every reload).
export function applyGameResult(prev, dateKey, won, attemptNumber) {
  if (prev.lastCompletedDate === dateKey) return prev;

  const next = {
    ...prev,
    gamesPlayed: prev.gamesPlayed + 1,
    lastPlayedDate: dateKey,
    lastCompletedDate: dateKey,
  };

  if (won) {
    next.gamesWon = prev.gamesWon + 1;
    next.distribution = {
      ...prev.distribution,
      [attemptNumber]: (prev.distribution[attemptNumber] || 0) + 1,
    };
    const continues = isConsecutiveDay(prev.lastCompletedDate, dateKey) || prev.gamesPlayed === 0;
    next.currentStreak = continues ? prev.currentStreak + 1 : 1;
    next.maxStreak = Math.max(prev.maxStreak, next.currentStreak);
  } else {
    next.currentStreak = 0;
  }

  return next;
}

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / DAY_MS);
}

// A streak only survives if the last completed game was today or yesterday
// (ET). Returns `stats` unchanged when nothing is stale. maxStreak is kept.
export function resetStaleStreak(stats, todayKey) {
  if (!stats.currentStreak || !stats.lastCompletedDate) return stats;
  const gap = daysBetween(stats.lastCompletedDate, todayKey);
  return gap === 0 || gap === 1 ? stats : { ...stats, currentStreak: 0 };
}

export function winPercent(stats) {
  return stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0;
}
