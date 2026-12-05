import { describe, it, expect, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({ supabase: null, getDeviceId: () => 'device-1' }));

const { sortRows, wouldQualify, findMyRow, fetchTodayBoard, LEADERBOARD_SIZE } = await import('../utils/leaderboard');

const config = { sort_direction: 'asc', tiebreak_direction: 'asc' };

describe('leaderboard', () => {
  it('sorts by attempt, then by solve time', () => {
    const rows = [
      { score: 2, tiebreak: 10 },
      { score: 1, tiebreak: 90 },
      { score: 1, tiebreak: 30 },
    ];
    expect(sortRows(rows, config)).toEqual([
      { score: 1, tiebreak: 30 },
      { score: 1, tiebreak: 90 },
      { score: 2, tiebreak: 10 },
    ]);
  });

  it('qualifies while the board has room or the score beats someone', () => {
    const full = Array.from({ length: LEADERBOARD_SIZE }, () => ({ score: 2 }));
    expect(wouldQualify(3, [], config)).toBe(true);
    expect(wouldQualify(2, full, config)).toBe(true);
    expect(wouldQualify(3, full, config)).toBe(false);
    expect(wouldQualify(3, full.map(() => ({ score: 1 })), config)).toBe(false);
  });

  it('finds this device\'s row', () => {
    const mine = { device_id: 'device-1' };
    expect(findMyRow('sequence', [{ device_id: 'x' }, mine])).toBe(mine);
    expect(findMyRow('sequence', [])).toBeNull();
  });

  it('returns an empty board when offline', async () => {
    expect(await fetchTodayBoard('sequence', '2026-06-01')).toEqual({ rows: [], config: null });
  });
});
