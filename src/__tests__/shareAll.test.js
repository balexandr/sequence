import { describe, it, expect, beforeEach } from 'vitest';
import { recordTodayShare, getCompletedTodayCount, buildShareAllText, TOTAL_GAMES } from '../utils/shareAll';

// Minimal cookie jar standing in for document.cookie.
beforeEach(() => {
  const jar = new Map();
  globalThis.document = {
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(str) {
      const [pair] = str.split(';');
      const i = pair.indexOf('=');
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    },
  };
});

describe('shareAll', () => {
  it('counts and stitches only today\'s entries', () => {
    recordTodayShare('sequence', '2026-06-01', 'Sequence #21 1/3\n\n🟩🟩🟩🟩🟩🟩');
    recordTodayShare('knot', '2026-05-31', 'old');
    expect(getCompletedTodayCount('2026-06-01')).toBe(1);
    expect(buildShareAllText('2026-06-01')).toBe(
      `Noodle Games: 1/${TOTAL_GAMES} solved today 🍜\n\nSequence #21 1/3\n\n🟩🟩🟩🟩🟩🟩`
    );
  });

  it('returns empty text when nothing is done', () => {
    expect(buildShareAllText('2026-06-01')).toBe('');
  });
});
