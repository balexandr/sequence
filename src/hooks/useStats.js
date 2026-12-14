import { useState, useCallback, useEffect } from 'react';
import { getDefaultStats, applyGameResult, resetStaleStreak, winPercent, getTodayKey } from '../utils/game';
import { syncStats, mergeStats } from '../lib/statsSync';

const STATS_KEY = 'sequence-stats';
const HISTORY_KEY = 'sequence-history';

// Loads stats, zeroing (and saving) a streak whose last game was before
// yesterday so the UI never shows a streak that has already lapsed.
function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return getDefaultStats();
    const stored = { ...getDefaultStats(), ...JSON.parse(raw) };
    const stats = resetStaleStreak(stored, getTodayKey());
    if (stats !== stored) save(STATS_KEY, stats);
    return stats;
  } catch {
    return getDefaultStats();
  }
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function useStats() {
  const [stats, setStats] = useState(loadStats);
  const [history, setHistory] = useState(loadHistory);

  // Signed in: fold in this game's account history so streaks follow the
  // player across devices (hub STATS_SYNC_DESIGN.md).
  useEffect(() => {
    let live = true;
    syncStats('sequence').then((server) => {
      if (!live || !server) return;
      setStats((prev) => {
        const next = mergeStats(prev, server);
        if (next !== prev) save(STATS_KEY, next);
        return next;
      });
    });
    return () => { live = false; };
  }, []);

  const recordGame = useCallback((dateKey, won, attemptNumber, attempts) => {
    setStats((prev) => {
      const next = applyGameResult(prev, dateKey, won, attemptNumber);
      if (next !== prev) save(STATS_KEY, next);
      return next;
    });

    setHistory((prev) => {
      const next = {
        ...prev,
        [dateKey]: { won, attemptNumber, attempts, completedAt: new Date().toISOString() },
      };
      save(HISTORY_KEY, next);
      return next;
    });
  }, []);

  return { stats, history, winPct: winPercent(stats), recordGame };
}
