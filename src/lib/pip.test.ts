import { describe, expect, it } from 'vitest';
import { pipHiddenOn, pipSay, type PipContext } from './pip';

const NOON = new Date('2026-12-02T13:00:00').getTime();
const base: PipContext = { route: '/', now: NOON, name: 'Ava', todayMs: 0, goalMs: 90 * 60_000, streakDays: 0, todayCounted: false, hasSubjects: true, realSessions: 3, examSoon: null, signedIn: false, weekCells: 0, variant: 0 };
const say = (patch: Partial<PipContext>) => pipSay({ ...base, ...patch });

describe('Pip on Home', () => {
  it('asks for subjects first, then for a first session', () => {
    expect(say({ hasSubjects: false })?.text).toMatch(/subjects|studying/i);
    expect(say({ realSessions: 0 })?.text).toMatch(/five minutes|first cell/i);
  });

  it('cheers a finished goal, and names the person', () => {
    const l = say({ todayMs: 90 * 60_000 });
    expect(l?.pose).toBe('cheering');
    expect(l?.text).toContain('Ava');
  });

  it('puts a close exam ahead of the streak and the greeting', () => {
    const l = say({ examSoon: { subject: 'Physics', days: 3 }, streakDays: 5 });
    expect(l?.text).toContain('Physics is in 3 days');
    expect(say({ examSoon: { subject: 'Physics', days: 0 } })?.text).toContain('is today');
    expect(say({ examSoon: { subject: 'Physics', days: 20 } })?.text).not.toContain('Physics');
  });

  it('reminds of a streak that today hasn’t counted for yet', () => {
    expect(say({ streakDays: 4 })?.text).toContain('4-day streak');
    expect(say({ streakDays: 4, todayCounted: true })?.text).not.toContain('streak');
  });

  it('is sleepy late at night and greets by time of day otherwise', () => {
    expect(say({ now: new Date('2026-12-02T23:40:00').getTime() })?.pose).toBe('sleepy');
    expect(say({ now: new Date('2026-12-02T08:00:00').getTime() })?.text).toMatch(/morning/i);
    expect(say({ now: new Date('2026-12-02T20:00:00').getTime() })?.text).toMatch(/evening/i);
  });

  it('varies between equivalent lines', () => {
    const lines = new Set([0, 1, 2, 3].map((variant) => say({ variant })?.text));
    expect(lines.size).toBeGreaterThan(1);
  });
});

describe('Pip on other pages', () => {
  it('has something for each main page', () => {
    for (const route of ['/study', '/progress', '/friends', '/exams', '/garage', '/league', '/settings', '/car/bmw-x1']) expect(say({ route })?.text).toBeTruthy();
  });

  it('points a signed-out person at sign-in on Friends', () => {
    expect(say({ route: '/friends' })?.text).toMatch(/sign in/i);
    expect(say({ route: '/friends', signedIn: true })?.text).not.toMatch(/sign in/i);
  });

  it('stays quiet on pages that need attention or have their own mascot', () => {
    for (const route of ['/session', '/done', '/welcome', '/back', '/admin']) {
      expect(pipHiddenOn(route)).toBe(true);
      expect(say({ route })).toBeNull();
    }
    expect(pipHiddenOn('/progress')).toBe(false);
  });
});
