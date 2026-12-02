import { describe, expect, it } from 'vitest';
import { comeBackOffers, homeInstallWanted, type ComeBackInputs } from './comeback';

const base: ComeBackInputs = { realSessions: 1, standalone: false, canPrompt: true, ios: false, installDismissed: false, permission: 'default', notify: false, notifyDismissed: false };

describe('come-back offers after a saved session', () => {
  it('offers both the install and reminders after the first session', () => {
    expect(comeBackOffers(base)).toEqual({ install: true, remind: true });
  });

  it('asks on the first two sessions only, and never for sample data', () => {
    expect(comeBackOffers({ ...base, realSessions: 2 })).toEqual({ install: true, remind: true });
    expect(comeBackOffers({ ...base, realSessions: 3 })).toEqual({ install: false, remind: false });
    expect(comeBackOffers({ ...base, realSessions: 0 })).toEqual({ install: false, remind: false });
  });

  it('skips what is already done or turned down', () => {
    expect(comeBackOffers({ ...base, standalone: true }).install).toBe(false);
    expect(comeBackOffers({ ...base, installDismissed: true }).install).toBe(false);
    expect(comeBackOffers({ ...base, notify: true }).remind).toBe(false);
    expect(comeBackOffers({ ...base, notifyDismissed: true }).remind).toBe(false);
    expect(comeBackOffers({ ...base, permission: 'denied' }).remind).toBe(false);
    expect(comeBackOffers({ ...base, permission: 'unsupported' }).remind).toBe(false);
  });

  it('needs a way to install: the browser prompt, or the iPhone Share steps', () => {
    expect(comeBackOffers({ ...base, canPrompt: false, ios: false }).install).toBe(false);
    expect(comeBackOffers({ ...base, canPrompt: false, ios: true }).install).toBe(true);
  });
});

describe('the install card on Home', () => {
  const base = { realSessions: 1, standalone: false, canPrompt: true, ios: false, installDismissed: false };

  it('waits until a real session has been finished', () => {
    expect(homeInstallWanted({ ...base, realSessions: 0 })).toBe(false);
    expect(homeInstallWanted(base)).toBe(true);
  });

  it('stays for later sessions until installed or dismissed', () => {
    expect(homeInstallWanted({ ...base, realSessions: 12 })).toBe(true);
    expect(homeInstallWanted({ ...base, standalone: true })).toBe(false);
    expect(homeInstallWanted({ ...base, installDismissed: true })).toBe(false);
  });

  it('needs a way to install: the browser prompt, or iPhone steps', () => {
    expect(homeInstallWanted({ ...base, canPrompt: false })).toBe(false);
    expect(homeInstallWanted({ ...base, canPrompt: false, ios: true })).toBe(true);
  });
});
