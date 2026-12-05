import { describe, it, expect } from 'vitest';
import {
  MAX_ATTEMPTS,
  EPOCH,
  getTodayKey,
  getPuzzleNumber,
  shuffleUnsolved,
  scoreGuess,
  isSolved,
  buildShareText,
  parseSavedState,
  getDefaultStats,
  isConsecutiveDay,
  applyGameResult,
  winPercent,
} from '../utils/game';

describe('getTodayKey', () => {
  it('uses US Eastern time, not UTC', () => {
    // 03:00 UTC on Jun 2 is 23:00 EDT on Jun 1.
    expect(getTodayKey(new Date('2026-06-02T03:00:00Z'))).toBe('2026-06-01');
    expect(getTodayKey(new Date('2026-06-02T04:00:00Z'))).toBe('2026-06-02');
  });

  it('handles standard time (EST, UTC-5)', () => {
    expect(getTodayKey(new Date('2026-12-05T04:59:00Z'))).toBe('2026-12-04');
    expect(getTodayKey(new Date('2026-12-05T05:00:00Z'))).toBe('2026-12-05');
  });
});

describe('getPuzzleNumber', () => {
  it('starts at #1 on the epoch', () => {
    expect(getPuzzleNumber(EPOCH)).toBe(1);
    expect(getPuzzleNumber('2026-05-13')).toBe(2);
  });

  it('is not thrown off by DST changes', () => {
    expect(getPuzzleNumber('2026-11-01')).toBe(174);
    expect(getPuzzleNumber('2026-11-02')).toBe(175);
    expect(getPuzzleNumber('2027-03-31')).toBe(324);
  });
});

describe('scoreGuess / isSolved', () => {
  const answer = ['a', 'b', 'c', 'd', 'e', 'f'];

  it('marks each position', () => {
    expect(scoreGuess(['a', 'c', 'b', 'd', 'f', 'e'], answer)).toEqual([
      'correct', 'wrong', 'wrong', 'correct', 'wrong', 'wrong',
    ]);
  });

  it('detects a solve', () => {
    expect(isSolved(scoreGuess(answer, answer))).toBe(true);
    expect(isSolved(scoreGuess(['b', 'a', 'c', 'd', 'e', 'f'], answer))).toBe(false);
  });
});

describe('shuffleUnsolved', () => {
  const answer = ['a', 'b', 'c', 'd', 'e', 'f'];

  it('returns a permutation of the items', () => {
    const out = shuffleUnsolved(answer, answer);
    expect([...out].sort()).toEqual(answer);
  });

  it('reshuffles when the first shuffle happens to be solved', () => {
    // random() = 0.999 keeps every element in place (j === i), so the first
    // pass is the solved order; the second pass (random() = 0) is not.
    const values = [...Array(5).fill(0.999), ...Array(5).fill(0)];
    const random = () => values.shift();
    const out = shuffleUnsolved(answer, answer, random);
    expect(out).not.toEqual(answer);
    expect(values).toHaveLength(0);
  });

  it('never mutates the input', () => {
    const items = [...answer];
    shuffleUnsolved(items, answer);
    expect(items).toEqual(answer);
  });
});

describe('buildShareText', () => {
  const miss = ['correct', 'wrong', 'wrong', 'correct', 'correct', 'wrong'];
  const hit = Array(6).fill('correct');

  it('formats a win', () => {
    expect(buildShareText({ puzzleNumber: 7, attempts: [miss, hit], attemptNumber: 2, won: true }))
      .toBe('Sequence #7 2/3\n\n🟩🟥🟥🟩🟩🟥\n🟩🟩🟩🟩🟩🟩');
  });

  it('formats a loss with X', () => {
    const text = buildShareText({ puzzleNumber: 9, attempts: [miss, miss, miss], attemptNumber: 3, won: false });
    expect(text.split('\n')[0]).toBe(`Sequence #9 X/${MAX_ATTEMPTS}`);
    expect(text.split('\n')).toHaveLength(5);
  });
});

describe('parseSavedState', () => {
  const valid = { dateKey: '2026-06-01', items: ['a'], attempts: [], attemptNumber: 0, gameStatus: 'playing' };

  it('returns a valid save for the same day', () => {
    expect(parseSavedState(JSON.stringify(valid), '2026-06-01')).toEqual(valid);
  });

  it('rejects a save from another day', () => {
    expect(parseSavedState(JSON.stringify(valid), '2026-06-02')).toBeNull();
  });

  it.each([
    ['missing', null],
    ['corrupt JSON', '{nope'],
    ['JSON null', 'null'],
    ['items not an array', JSON.stringify({ ...valid, items: 'x' })],
    ['attempts missing', JSON.stringify({ ...valid, attempts: undefined })],
    ['bad attemptNumber', JSON.stringify({ ...valid, attemptNumber: '1' })],
    ['unknown status', JSON.stringify({ ...valid, gameStatus: 'paused' })],
  ])('rejects %s', (_label, raw) => {
    expect(parseSavedState(raw, '2026-06-01')).toBeNull();
  });
});

describe('isConsecutiveDay', () => {
  it('is true only for adjacent days', () => {
    expect(isConsecutiveDay('2026-06-01', '2026-06-02')).toBe(true);
    expect(isConsecutiveDay('2026-06-01', '2026-06-01')).toBe(false);
    expect(isConsecutiveDay('2026-06-01', '2026-06-03')).toBe(false);
    expect(isConsecutiveDay(null, '2026-06-01')).toBe(false);
  });
});

describe('applyGameResult', () => {
  it('records a first win', () => {
    const s = applyGameResult(getDefaultStats(), '2026-06-01', true, 2);
    expect(s).toMatchObject({
      gamesPlayed: 1, gamesWon: 1, currentStreak: 1, maxStreak: 1,
      lastPlayedDate: '2026-06-01', lastCompletedDate: '2026-06-01',
    });
    expect(s.distribution).toEqual({ 1: 0, 2: 1, 3: 0 });
  });

  it('extends the streak on consecutive days and resets after a gap', () => {
    let s = applyGameResult(getDefaultStats(), '2026-06-01', true, 1);
    s = applyGameResult(s, '2026-06-02', true, 3);
    expect(s.currentStreak).toBe(2);
    s = applyGameResult(s, '2026-06-04', true, 1);
    expect(s.currentStreak).toBe(1);
    expect(s.maxStreak).toBe(2);
    expect(s.distribution).toEqual({ 1: 2, 2: 0, 3: 1 });
  });

  it('a loss zeroes the streak but keeps max', () => {
    let s = applyGameResult(getDefaultStats(), '2026-06-01', true, 1);
    s = applyGameResult(s, '2026-06-02', false, 3);
    expect(s).toMatchObject({ gamesPlayed: 2, gamesWon: 1, currentStreak: 0, maxStreak: 1 });
  });

  it('does not double-record the same date', () => {
    const s = applyGameResult(getDefaultStats(), '2026-06-01', true, 1);
    expect(applyGameResult(s, '2026-06-01', true, 1)).toBe(s);
  });

  it('does not mutate the previous stats', () => {
    const prev = getDefaultStats();
    applyGameResult(prev, '2026-06-01', true, 1);
    expect(prev).toEqual(getDefaultStats());
  });
});

describe('winPercent', () => {
  it('rounds and handles zero games', () => {
    expect(winPercent(getDefaultStats())).toBe(0);
    expect(winPercent({ gamesPlayed: 3, gamesWon: 2 })).toBe(67);
  });
});
