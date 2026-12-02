import { describe, expect, it } from 'vitest';
import { HOLD_MS, holdProgress } from './holdFill';

describe('hold to fill', () => {
  it('fills while held and stops at one', () => {
    expect(holdProgress(0, HOLD_MS / 2, true)).toBeCloseTo(0.5);
    expect(holdProgress(0.9, HOLD_MS, true)).toBe(1);
  });

  it('drains twice as fast when let go, and never goes below zero', () => {
    expect(holdProgress(0.5, HOLD_MS / 4, false)).toBeCloseTo(0);
    expect(holdProgress(0.2, HOLD_MS, false)).toBe(0);
  });

  it('does not let a quick tap fill the cell', () => {
    let p = 0;
    p = holdProgress(p, 120, true);
    p = holdProgress(p, 600, false);
    expect(p).toBe(0);
  });
});
