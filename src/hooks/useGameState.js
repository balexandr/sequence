import { useState, useCallback, useEffect, useRef } from 'react';
import puzzles from '../data/puzzles.json';
import {
  MAX_ATTEMPTS,
  getTodayKey,
  getPuzzleNumber,
  msUntilNextEtMidnight,
  buildInitialState,
  scoreGuess,
  isSolved,
  buildShareText,
  parseSavedState,
} from '../utils/game';

const STORAGE_KEY = 'sequence-game-state';

function loadState(dateKey) {
  try {
    return parseSavedState(localStorage.getItem(STORAGE_KEY), dateKey);
  } catch {
    return null;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage unavailable
  }
}

export function useGameState() {
  const [dateKey, setDateKey] = useState(getTodayKey);
  const puzzle = puzzles[dateKey];
  const puzzleNumber = getPuzzleNumber(dateKey);

  const [items, setItems] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [guessOrders, setGuessOrders] = useState([]);
  const [attemptNumber, setAttemptNumber] = useState(0);
  const [gameStatus, setGameStatus] = useState('playing'); // 'playing' | 'won' | 'lost'
  const [feedback, setFeedback] = useState(null); // array of 'correct'|'wrong' or null
  const [showFeedback, setShowFeedback] = useState(false);
  const [initialized, setInitialized] = useState(false);
  // Leaderboard tiebreak: solve time, read back only at the instant of a
  // winning submit. Restarts on a reload mid-puzzle, persisted once a win
  // happens so a later reload keeps the real time.
  const startTimeRef = useRef(null);
  const [elapsedSecondsAtWin, setElapsedSecondsAtWin] = useState(null);

  // Roll over to the next puzzle at midnight ET even if the tab stays open.
  // Also re-checks when the tab regains focus, since timers stall in
  // background tabs and while the device sleeps.
  useEffect(() => {
    const sync = () => setDateKey(getTodayKey());
    let t;
    const schedule = () => {
      t = setTimeout(() => { sync(); schedule(); }, msUntilNextEtMidnight() + 1000);
    };
    schedule();
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  // Load (or reset to) the state for dateKey. Every field is set so a
  // rollover never carries over the previous day's board, status or timer.
  useEffect(() => {
    const saved = puzzle ? loadState(dateKey) : null;
    const s = buildInitialState(puzzle, saved);
    setItems(s.items);
    setAttempts(s.attempts);
    setGuessOrders(s.guessOrders);
    setAttemptNumber(s.attemptNumber);
    setGameStatus(s.gameStatus);
    setFeedback(s.feedback);
    setShowFeedback(s.showFeedback);
    setElapsedSecondsAtWin(s.elapsedSecondsAtWin);
    startTimeRef.current = s.gameStatus === 'playing' ? performance.now() : null;
    setInitialized(true);
  }, [dateKey]);

  useEffect(() => {
    if (!initialized || !puzzle) return;
    saveState({
      dateKey,
      items,
      attempts,
      guessOrders,
      attemptNumber,
      gameStatus,
      feedback,
      elapsedSecondsAtWin,
    });
  }, [items, attempts, guessOrders, attemptNumber, gameStatus, feedback, elapsedSecondsAtWin, initialized]);

  const reorderItems = useCallback((newOrder) => {
    if (gameStatus !== 'playing') return;
    if (showFeedback) {
      setShowFeedback(false);
      setFeedback(null);
    }
    setItems(newOrder);
  }, [gameStatus, showFeedback]);

  const submitGuess = useCallback(() => {
    if (!puzzle || gameStatus !== 'playing' || showFeedback) return;

    const result = scoreGuess(items, puzzle.answer);
    const newAttemptNumber = attemptNumber + 1;

    setFeedback(result);
    setShowFeedback(true);
    setAttempts([...attempts, result]);
    setGuessOrders([...guessOrders, [...items]]);
    setAttemptNumber(newAttemptNumber);

    if (isSolved(result)) {
      setGameStatus('won');
      setElapsedSecondsAtWin(
        startTimeRef.current ? Math.round((performance.now() - startTimeRef.current) / 1000) : null
      );
    } else if (newAttemptNumber >= MAX_ATTEMPTS) {
      setGameStatus('lost');
    }
  }, [puzzle, items, attempts, guessOrders, attemptNumber, gameStatus, showFeedback]);

  const generateShareText = useCallback(() => {
    if (!puzzle) return '';
    return buildShareText({ puzzleNumber, attempts, attemptNumber, won: gameStatus === 'won' });
  }, [puzzle, puzzleNumber, attempts, attemptNumber, gameStatus]);

  return {
    puzzle,
    items,
    attempts,
    attemptNumber,
    maxAttempts: MAX_ATTEMPTS,
    gameStatus,
    feedback,
    showFeedback,
    initialized,
    dateKey,
    puzzleNumber,
    elapsedSecondsAtWin,
    lastGuessOrder: guessOrders.length > 0 ? guessOrders[guessOrders.length - 1] : items,
    reorderItems,
    submitGuess,
    generateShareText,
  };
}
