/**
 * Helpers for when a screen breaks.
 *
 * After a new version is published, an app that was already open can ask for a piece of itself (a screen loaded on demand) that no
 * longer exists on the server. That shows up as a "failed to load" error, and the right answer is simply to reload once and pick up the
 * new version. Any other error gets a calm "something went wrong" screen instead of a blank page.
 */

const CHUNK_ERROR = /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading (css )?chunk [\w-]+ failed|unable to preload css/i;

/** Whether an error means "part of the app couldn't be downloaded", which a reload usually fixes. */
export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : typeof err === 'string' ? err : '';
  return CHUNK_ERROR.test(msg);
}

const RELOAD_KEY = 'hexagon.reloaded';
/** One automatic reload at most this often, so a real outage can't put the app in a reload loop. */
export const RELOAD_COOLDOWN_MS = 60_000;

interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Whether an automatic reload is allowed now (not done in the last minute). Remembers that it was done. */
export function takeAutoReload(storage: KeyValue | null, now = Date.now()): boolean {
  if (!storage) return false; // with nothing to remember it by, a reload could repeat forever
  try {
    const last = Number(storage.getItem(RELOAD_KEY) ?? 0);
    if (Number.isFinite(last) && now - last < RELOAD_COOLDOWN_MS) return false;
    storage.setItem(RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}
