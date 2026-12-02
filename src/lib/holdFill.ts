/** How long the "hold to fill your first cell" moment takes when held the whole way. */
export const HOLD_MS = 1800;

/** Progress from 0 to 1 after `dtMs`: holding fills it, letting go drains it twice as fast, so a tap doesn't count. */
export function holdProgress(progress: number, dtMs: number, pressed: boolean): number {
  const next = pressed ? progress + dtMs / HOLD_MS : progress - dtMs / (HOLD_MS / 2);
  return Math.min(1, Math.max(0, next));
}
