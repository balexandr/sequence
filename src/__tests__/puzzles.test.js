import { describe, it, expect } from 'vitest';
import puzzles from '../data/puzzles.json';
import { EPOCH, getPuzzleNumber } from '../utils/game';

const dates = Object.keys(puzzles).sort();

describe('puzzles.json', () => {
  it('starts on the epoch and has no gaps', () => {
    expect(dates[0]).toBe(EPOCH);
    dates.forEach((d, i) => expect(getPuzzleNumber(d)).toBe(i + 1));
  });

  it.each(dates)('%s is well formed', (date) => {
    const { prompt, hint, items, answer } = puzzles[date];
    expect(prompt.trim()).not.toBe('');
    expect(hint.trim()).not.toBe('');
    expect(items).toHaveLength(6);
    expect(new Set(items).size).toBe(6);
    items.forEach((item) => expect(item.trim()).not.toBe(''));
    // answer is the same six items, just ordered
    expect([...answer].sort()).toEqual([...items].sort());
  });
});
