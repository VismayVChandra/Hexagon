import { describe, expect, it } from 'vitest';
import { RELOAD_COOLDOWN_MS, isChunkLoadError, takeAutoReload } from './appErrors';

describe('telling a missing piece of the app from a real bug', () => {
  it('recognises the errors browsers give when a lazily loaded file is gone', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/Race-abc.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Loading chunk 12 failed.'))).toBe(true);
  });

  it('does not mistake an ordinary bug for one', () => {
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'name')"))).toBe(false);
    expect(isChunkLoadError('nope')).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });
});

describe('reloading by itself', () => {
  const fake = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };

  it('allows one reload, then waits a minute', () => {
    const s = fake();
    expect(takeAutoReload(s, 1_000_000)).toBe(true);
    expect(takeAutoReload(s, 1_000_000 + 5_000)).toBe(false);
    expect(takeAutoReload(s, 1_000_000 + RELOAD_COOLDOWN_MS + 1)).toBe(true);
  });

  it('does not reload when it cannot remember that it did', () => {
    expect(takeAutoReload(null)).toBe(false);
    const broken = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    expect(takeAutoReload(broken)).toBe(false);
  });
});
