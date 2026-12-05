import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// CSS Modules rename bare animation names, so a module that uses a keyframe
// from global index.css must wrap it in global(); otherwise it never plays.
const src = join(__dirname, '..');
const keyframes = (css) => new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
const globalFrames = keyframes(readFileSync(join(src, 'index.css'), 'utf8'));
const modules = [
  join(src, 'App.module.css'),
  ...readdirSync(join(src, 'components')).filter((f) => f.endsWith('.module.css')).map((f) => join(src, 'components', f)),
];
const KEYWORDS = new Set(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'infinite', 'both', 'forwards', 'backwards', 'none', 'alternate', 'reverse', 'normal', 'running', 'paused']);

describe('CSS module animations', () => {
  it.each(modules)('%s references only keyframes that exist', (file) => {
    const css = readFileSync(file, 'utf8');
    const local = keyframes(css);
    for (const [, value] of css.matchAll(/animation(?:-name)?\s*:\s*([^;]+);/g)) {
      for (const part of value.split(',')) {
        const global = part.match(/global\(([\w-]+)\)/);
        if (global) {
          expect(globalFrames, `${global[1]} in index.css`).toContain(global[1]);
          continue;
        }
        const name = part.trim().split(/\s+/).find((t) => /^[a-zA-Z][\w-]*$/.test(t) && !KEYWORDS.has(t) && !t.startsWith('cubic'));
        if (name) expect(local, `${name} defined in ${file} or wrapped in global()`).toContain(name);
      }
    }
  });
});
