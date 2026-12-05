import { describe, it, expect } from 'vitest';
import { toLeaderboardScore } from '../utils/leaderboardScore';

describe('toLeaderboardScore', () => {
  it('uses attempt as score and seconds as tiebreak', () => {
    expect(toLeaderboardScore(2, 75)).toEqual({ score: 2, tiebreak: 75, scoreDisplay: 'Attempt 2/3 · 01:15' });
  });

  it('omits time when unknown', () => {
    expect(toLeaderboardScore(1, null)).toEqual({ score: 1, tiebreak: null, scoreDisplay: 'Attempt 1/3' });
  });
});
