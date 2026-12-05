import { describe, it, expect } from 'vitest';
import {
  msUntilNextEtMidnight,
  buildInitialState,
  shouldRecordResult,
  resetStaleStreak,
  getDefaultStats,
} from '../utils/game';

const H = 3600000;

describe('msUntilNextEtMidnight', () => {
  it('counts to ET midnight in standard time', () => {
    // 18:00 EST
    expect(msUntilNextEtMidnight(new Date('2026-12-04T23:00:00Z'))).toBe(6 * H);
    expect(msUntilNextEtMidnight(new Date('2026-12-05T04:59:59Z'))).toBe(1000);
  });

  it('counts to ET midnight in daylight time', () => {
    // 20:00 EDT
    expect(msUntilNextEtMidnight(new Date('2026-07-01T00:00:00Z'))).toBe(4 * H);
  });

  it('is a full day right at ET midnight', () => {
    expect(msUntilNextEtMidnight(new Date('2026-07-01T04:00:00Z'))).toBe(24 * H);
  });

  it('handles the 23h and 25h DST days', () => {
    // Mar 8 2026 springs forward: 01:00 EST to next midnight EDT is 22h.
    expect(msUntilNextEtMidnight(new Date('2026-03-08T06:00:00Z'))).toBe(22 * H);
    // Nov 1 2026 falls back: 00:00 EDT to next midnight EST is 25h.
    expect(msUntilNextEtMidnight(new Date('2026-11-01T04:00:00Z'))).toBe(25 * H);
  });

  it('does not depend on the viewer time zone', () => {
    // 09:00 in Tokyo on Dec 5 is 19:00 EST on Dec 4: 5h to go, not 15h.
    const now = new Date('2026-12-05T09:00:00+09:00');
    expect(msUntilNextEtMidnight(now)).toBe(5 * H);
  });
});

describe('buildInitialState', () => {
  const puzzle = { items: ['a', 'b', 'c', 'd', 'e', 'f'], answer: ['f', 'e', 'd', 'c', 'b', 'a'] };

  it('fresh day resets every field (midnight rollover)', () => {
    const s = buildInitialState(puzzle, null);
    expect(s).toMatchObject({
      attempts: [], guessOrders: [], attemptNumber: 0, gameStatus: 'playing',
      feedback: null, showFeedback: false, elapsedSecondsAtWin: null,
    });
    expect([...s.items].sort()).toEqual([...puzzle.items].sort());
    expect(s.items).not.toEqual(puzzle.answer);
  });

  it('no puzzle gives an empty board', () => {
    expect(buildInitialState(undefined, null).items).toEqual([]);
  });

  it('restores a finished save with feedback showing', () => {
    const saved = {
      items: puzzle.answer, attempts: [['correct']], attemptNumber: 1, gameStatus: 'won',
      feedback: ['correct'], elapsedSecondsAtWin: 42,
    };
    expect(buildInitialState(puzzle, saved)).toEqual({
      items: puzzle.answer, attempts: [['correct']], guessOrders: [], attemptNumber: 1,
      gameStatus: 'won', feedback: ['correct'], showFeedback: true, elapsedSecondsAtWin: 42,
    });
  });
});

describe('shouldRecordResult', () => {
  it('fires on a finish not yet in history', () => {
    expect(shouldRecordResult('won', {}, '2026-06-01')).toBe(true);
    expect(shouldRecordResult('lost', { '2026-05-31': {} }, '2026-06-01')).toBe(true);
  });

  it('skips a reload of an already recorded finish', () => {
    expect(shouldRecordResult('won', { '2026-06-01': { won: true } }, '2026-06-01')).toBe(false);
  });

  it('skips while playing', () => {
    expect(shouldRecordResult('playing', {}, '2026-06-01')).toBe(false);
  });
});

describe('resetStaleStreak', () => {
  const stats = { ...getDefaultStats(), currentStreak: 4, maxStreak: 9, lastCompletedDate: '2026-06-01' };

  it('keeps a streak played today or yesterday', () => {
    expect(resetStaleStreak(stats, '2026-06-01')).toBe(stats);
    expect(resetStaleStreak(stats, '2026-06-02')).toBe(stats);
  });

  it('zeroes a lapsed streak but keeps maxStreak', () => {
    const s = resetStaleStreak(stats, '2026-06-03');
    expect(s.currentStreak).toBe(0);
    expect(s.maxStreak).toBe(9);
    expect(stats.currentStreak).toBe(4);
  });

  it('leaves new players alone', () => {
    const fresh = getDefaultStats();
    expect(resetStaleStreak(fresh, '2026-06-03')).toBe(fresh);
  });
});
