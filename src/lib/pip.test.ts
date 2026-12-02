import { describe, expect, it } from 'vitest';
import { pipHiddenOn, pipSay, sessionPip, type PipContext, type SessionMoment } from './pip';

const NOON = new Date('2026-12-02T13:00:00').getTime();
const base: PipContext = { route: '/', now: NOON, name: 'Ava', todayMs: 0, goalMs: 90 * 60_000, streakDays: 0, todayCounted: false, hasSubjects: true, realSessions: 3, examSoon: null, signedIn: false, weekCells: 0, freezes: 0, savedYesterday: false, questsToCollect: 0, variant: 0 };
const say = (patch: Partial<PipContext>) => pipSay({ ...base, ...patch });

describe('Pip on Home', () => {
  it('asks for subjects first, then for a first session', () => {
    expect(say({ hasSubjects: false })?.text).toMatch(/five minutes|first honey cell/i);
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

  it('mentions a streak freeze: one in stock, or one that just saved the streak', () => {
    expect(say({ streakDays: 5, freezes: 1 })?.text).toMatch(/freeze has your back/);
    const saved = say({ streakDays: 5, savedYesterday: true });
    expect(saved?.text).toMatch(/freeze covered yesterday/);
    expect(saved?.text).toContain('5-day streak');
  });

  it('points at quest rewards waiting to be collected', () => {
    expect(say({ questsToCollect: 1 })?.text).toMatch(/1 quest reward waiting/);
    expect(say({ questsToCollect: 3 })?.text).toMatch(/3 quest rewards waiting/);
    expect(say({ questsToCollect: 0 })?.text).not.toMatch(/quest/);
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
    for (const route of ['/session', '/done', '/welcome', '/back', '/admin', '/shop']) {
      expect(pipHiddenOn(route)).toBe(true);
      expect(say({ route })).toBeNull();
    }
    expect(pipHiddenOn('/progress')).toBe(false);
  });
});

const MIN = 60_000;
const moment = (patch: Partial<SessionMoment> = {}): SessionMoment => ({ studiedMs: 0, phase: 'focus', block: 1, progress: null, phaseLengthMs: null, phaseRemainingMs: null, todayMs: 0, ...patch });

describe('Pip inside the timer', () => {
  it('sends you off when the session has just begun, and not when you come back to a long one', () => {
    expect(sessionPip(null, moment({ studiedMs: 2000 }), 'Ava', 0)?.text).toContain('Let’s go, Ava');
    expect(sessionPip(null, moment({ studiedMs: 30 * MIN }), 'Ava', 0)).toBeNull();
  });

  it('cheers the first honey cell, then every sixth, and says nothing in between', () => {
    expect(sessionPip(moment({ studiedMs: 4.9 * MIN }), moment({ studiedMs: 5.1 * MIN }), '', 0)?.text).toMatch(/first honey cell/);
    expect(sessionPip(moment({ studiedMs: 9.9 * MIN }), moment({ studiedMs: 10.1 * MIN }), '', 0)).toBeNull();
    expect(sessionPip(moment({ studiedMs: 29.9 * MIN }), moment({ studiedMs: 30.1 * MIN }), '', 0)?.text).toMatch(/6 cells, 30 minutes/);
  });

  it('celebrates the golden cell at 25 minutes', () => {
    expect(sessionPip(moment({ studiedMs: 24.9 * MIN }), moment({ studiedMs: 25.1 * MIN }), '', 0)?.text).toMatch(/Golden cell/);
  });

  it('cheers the moment the daily goal is reached', () => {
    const l = sessionPip(moment({ studiedMs: 12 * MIN, todayMs: 89 * MIN }), moment({ studiedMs: 12.5 * MIN, todayMs: 90.1 * MIN }), 'Ava', 90 * MIN);
    expect(l?.text).toContain('Daily goal reached, Ava');
    expect(sessionPip(moment({ todayMs: 100 * MIN }), moment({ todayMs: 101 * MIN }), '', 90 * MIN)).toBeNull();
  });

  it('marks halfway, five minutes left and the last minute of a long countdown', () => {
    const base = { phaseLengthMs: 45 * MIN };
    expect(sessionPip(moment({ ...base, progress: 0.49, phaseRemainingMs: 23 * MIN }), moment({ ...base, progress: 0.51, phaseRemainingMs: 22 * MIN }), '', 0)?.text).toMatch(/Halfway/);
    expect(sessionPip(moment({ ...base, progress: 0.8, phaseRemainingMs: 5.1 * MIN }), moment({ ...base, progress: 0.9, phaseRemainingMs: 4.9 * MIN }), '', 0)?.text).toMatch(/Five minutes left/);
    expect(sessionPip(moment({ ...base, progress: 0.97, phaseRemainingMs: 1.1 * MIN }), moment({ ...base, progress: 0.98, phaseRemainingMs: 0.9 * MIN }), '', 0)?.text).toMatch(/One minute/);
  });

  it('keeps quiet about halfway on a short timer', () => {
    const short = { phaseLengthMs: 5 * MIN };
    expect(sessionPip(moment({ ...short, progress: 0.49, phaseRemainingMs: 2.6 * MIN }), moment({ ...short, progress: 0.51, phaseRemainingMs: 2.4 * MIN }), '', 0)).toBeNull();
  });

  it('speaks at the start and end of a Pomodoro break and when time is up', () => {
    expect(sessionPip(moment(), moment({ phase: 'break' }), '', 0)?.text).toMatch(/Break time/);
    expect(sessionPip(moment({ phase: 'break' }), moment({ block: 2 }), '', 0)?.text).toBe('Back to it. Block 2.');
    expect(sessionPip(moment(), moment({ phase: 'done' }), 'Ava', 0)?.text).toContain('Time’s up, Ava');
  });
});
