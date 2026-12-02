import { describe, expect, it } from 'vitest';
import { isTappable } from './touchFx';

/** Just enough of an element for the check: `closest` finds the tappable ancestor, if the fake has one. */
const el = (hit: { disabled?: boolean; ariaDisabled?: string } | null) =>
  ({ closest: () => (hit ? { disabled: hit.disabled, getAttribute: (n: string) => (n === 'aria-disabled' ? (hit.ariaDisabled ?? null) : null) } : null) }) as unknown as Element;

describe('which touches get feedback', () => {
  it('ignores places that aren’t tappable, and nothing at all', () => {
    expect(isTappable(null)).toBe(false);
    expect(isTappable(el(null))).toBe(false);
  });

  it('gives feedback on tappable things', () => {
    expect(isTappable(el({}))).toBe(true);
  });

  it('gives none on disabled buttons, however they are marked disabled', () => {
    expect(isTappable(el({ disabled: true }))).toBe(false);
    expect(isTappable(el({ ariaDisabled: 'true' }))).toBe(false);
  });
});
