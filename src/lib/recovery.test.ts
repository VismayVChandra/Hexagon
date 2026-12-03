import { describe, expect, it } from 'vitest';
import type { ActiveSession, TimerConfig } from '../types';
import { COUNT_AWAY_MAX_MS, computeView, continueFromLastSeen, countdownEndedAt, pause, recoveryPlan, sessionState } from './timer';
import { MIN } from './time';

const T0 = Date.UTC(2026, 11, 2, 10, 0, 0);

function make(config: TimerConfig, over: Partial<ActiveSession> = {}): ActiveSession {
  return { id: 'ses_t', subjectId: 'sub', topic: '', goal: '', config, startedAt: T0, runMs: 0, resumedAt: T0, lastSeenAt: T0, friendIds: [], ...over };
}

describe('where an open session is', () => {
  it('is running, paused, or a countdown waiting to be saved', () => {
    const sw = make({ mode: 'stopwatch' });
    expect(sessionState(sw, T0 + MIN)).toBe('running');
    expect(sessionState(pause(sw, T0 + MIN), T0 + 5 * MIN)).toBe('paused');
    const cd = make({ mode: 'countdown', targetMin: 5 });
    expect(sessionState(cd, T0 + 4 * MIN)).toBe('running');
    expect(sessionState(cd, T0 + 5 * MIN)).toBe('awaiting_completion');
    expect(sessionState(cd, T0 + 500 * MIN)).toBe('awaiting_completion');
  });

  it('knows when a countdown reached zero', () => {
    const cd = make({ mode: 'countdown', targetMin: 5 });
    expect(countdownEndedAt(cd)).toBe(T0 + 5 * MIN);
    expect(countdownEndedAt(make({ mode: 'stopwatch' }))).toBeNull();
    expect(countdownEndedAt(pause(cd, T0 + 2 * MIN))).toBeNull(); // paused short of zero
    const resumedLater = make({ mode: 'countdown', targetMin: 10 }, { runMs: 4 * MIN, resumedAt: T0 + 30 * MIN });
    expect(countdownEndedAt(resumedLater)).toBe(T0 + 36 * MIN);
  });

  it('never counts a countdown past its target, however long it is left', () => {
    const cd = make({ mode: 'countdown', targetMin: 5 });
    expect(computeView(cd, T0 + 5 * MIN).studiedMs).toBe(5 * MIN);
    expect(computeView(cd, T0 + 9 * 60 * MIN).studiedMs).toBe(5 * MIN);
  });
});

describe('what can be vouched for after a session was left behind', () => {
  it('counts a forgotten stopwatch only up to the last time it was seen, and offers nothing to add when the gap is too big to take on trust', () => {
    const s = make({ mode: 'stopwatch' }, { lastSeenAt: T0 + 40 * MIN });
    const p = recoveryPlan(s, T0 + 10 * 60 * MIN);
    expect(p.verifiedMs).toBe(40 * MIN);
    expect(p.awayMs).toBe(560 * MIN);
    expect(p.unverifiedMs).toBe(560 * MIN);
    expect(p.claimableMs).toBeNull();
    expect(p.canContinue).toBe(true);
  });

  it('lets someone count a gap they say they were studying through, but only up to the limit', () => {
    const s = make({ mode: 'stopwatch' }, { lastSeenAt: T0 + 40 * MIN });
    const inside = recoveryPlan(s, T0 + 40 * MIN + 90 * MIN);
    expect(inside.unverifiedMs).toBe(90 * MIN);
    expect(inside.claimableMs).toBe(130 * MIN);
    const edge = recoveryPlan(s, T0 + 40 * MIN + COUNT_AWAY_MAX_MS);
    expect(edge.claimableMs).toBe(40 * MIN + COUNT_AWAY_MAX_MS);
    const over = recoveryPlan(s, T0 + 40 * MIN + COUNT_AWAY_MAX_MS + MIN);
    expect(over.claimableMs).toBeNull();
  });

  it('has nothing to take on trust for a paused session: its time is exact', () => {
    const s = pause(make({ mode: 'stopwatch' }), T0 + 8 * MIN);
    const p = recoveryPlan(s, T0 + 6 * 60 * MIN);
    expect(p).toMatchObject({ paused: true, verifiedMs: 8 * MIN, awayMs: 0, unverifiedMs: 0, claimableMs: null, canContinue: false });
  });

  it('offers the full countdown for one that ran out while nobody was looking, never more than its length, and only carries on with a running one', () => {
    const s = make({ mode: 'countdown', targetMin: 25 }, { lastSeenAt: T0 + MIN });
    const p = recoveryPlan(s, T0 + 3 * 60 * MIN);
    expect(p.countdownDone).toBe(true);
    expect(p.verifiedMs).toBe(MIN);
    expect(p.unverifiedMs).toBe(24 * MIN);
    expect(p.claimableMs).toBe(25 * MIN);
    expect(p.canContinue).toBe(false);
    const stillCounting = recoveryPlan(s, T0 + 10 * MIN);
    expect(stillCounting.countdownDone).toBe(false);
    expect(stillCounting.canContinue).toBe(true);
  });

  it('takes nothing on trust for a very long countdown', () => {
    const s = make({ mode: 'countdown', targetMin: 300 }, { lastSeenAt: T0 + 10 * MIN });
    const p = recoveryPlan(s, T0 + 400 * MIN);
    expect(p.countdownDone).toBe(true);
    expect(p.claimableMs).toBeNull();
    expect(p.verifiedMs).toBe(10 * MIN);
  });

  it('keeps Pomodoro breaks out of what is credited', () => {
    const s = make({ mode: 'pomodoro', pomodoro: { focusMin: 25, breakMin: 5, longBreakMin: 15, cyclesBeforeLong: 4 } }, { lastSeenAt: T0 + 20 * MIN });
    const p = recoveryPlan(s, T0 + 20 * MIN + 30 * MIN);
    expect(p.verifiedMs).toBe(20 * MIN);
    // 30 minutes later the clock is 50 minutes in: 25 focus, 5 break, 20 focus
    expect(p.claimableMs).toBe(45 * MIN);
  });
});

describe('carrying on after being away', () => {
  it('restarts the clock from now and does not count the time nobody saw', () => {
    const s = make({ mode: 'stopwatch' }, { lastSeenAt: T0 + 40 * MIN });
    const now = T0 + 5 * 60 * MIN;
    const next = continueFromLastSeen(s, now);
    expect(next.resumedAt).toBe(now);
    expect(next.lastSeenAt).toBe(now);
    expect(computeView(next, now).studiedMs).toBe(40 * MIN);
    expect(computeView(next, now + 15 * MIN).studiedMs).toBe(55 * MIN);
  });

  it('leaves a paused session paused', () => {
    const s = pause(make({ mode: 'stopwatch' }), T0 + 8 * MIN);
    const next = continueFromLastSeen(s, T0 + 5 * 60 * MIN);
    expect(next.resumedAt).toBeNull();
    expect(computeView(next, T0 + 6 * 60 * MIN).studiedMs).toBe(8 * MIN);
  });
});
