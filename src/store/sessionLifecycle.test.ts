import { beforeEach, describe, expect, it } from 'vitest';
import { addManualSession, addSubject, applySyncedData, checkForAway, discardSession, finishSession, getState, heartbeat, initStore, pauseActive, resolveAway, startSession } from './store';
import { parseAppData } from '../storage/adapter';
import { cellsFromMs, timedMs } from '../lib/hive';
import { MIN } from '../lib/time';
import type { TimerConfig } from '../types';

const T0 = Date.UTC(2026, 11, 2, 10, 0, 0);
const HOUR = 60 * MIN;
let subjectId = '';

const begin = (config: TimerConfig, at = T0) => {
  const r = startSession({ subjectId, topic: '', goal: '', config, friendIds: [] }, at);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
/** Normal life: the app was open and beating every 10 minutes, up to this many minutes in. */
const beatUntil = (min: number) => {
  for (let m = 10; m <= min; m += 10) heartbeat(T0 + m * MIN);
  if (min % 10 !== 0) heartbeat(T0 + min * MIN);
};
const sessions = () => getState().data.sessions;
const cells = () => cellsFromMs(timedMs(sessions()));

beforeEach(async () => {
  await initStore();
  const r = addSubject('Physics');
  if (!r.ok) throw new Error(r.error);
  subjectId = r.value.id;
});

describe('saving a session', () => {
  it('records how it ended, and nothing else changes about a normal stopwatch session', () => {
    begin({ mode: 'stopwatch' });
    const r = finishSession('notes', undefined, T0 + 30 * MIN);
    expect(r.ok).toBe(true);
    const s = sessions()[0];
    expect(s.studiedMs).toBe(30 * MIN);
    expect(s.endedAt).toBe(T0 + 30 * MIN);
    expect(s.endReason).toBe('manual_finish');
    expect(s.recovered).toBeUndefined();
    expect(s.recoveryChoice).toBeUndefined();
    expect(getState().data.active).toBeNull();
    expect(cells()).toBe(6);
  });

  it('saves a session once: finishing twice, or a stale copy coming back, adds nothing and credits no honey twice', () => {
    const a = begin({ mode: 'stopwatch' });
    expect(finishSession('', undefined, T0 + 30 * MIN).ok).toBe(true);
    expect(finishSession('', undefined, T0 + 31 * MIN).ok).toBe(false); // nothing open any more
    expect(sessions()).toHaveLength(1);
    expect(cells()).toBe(6);

    // an old copy of the open session turns up again (another tab, a delayed sync)
    applySyncedData((d) => ({ ...d, active: a }));
    const again = finishSession('', undefined, T0 + 90 * MIN);
    expect(again.ok).toBe(true);
    expect(getState().data.active).toBeNull();
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0].studiedMs).toBe(30 * MIN);
    expect(cells()).toBe(6);
  });

  it('does not touch earlier history', () => {
    const manual = addManualSession({ subjectId, date: '2026-11-30', minutes: 45, notes: 'before' });
    if (!manual.ok) throw new Error(manual.error);
    const before = JSON.stringify(sessions()[0]);
    begin({ mode: 'stopwatch' });
    finishSession('', undefined, T0 + 20 * MIN);
    expect(JSON.stringify(sessions()[0])).toBe(before);
    expect(sessions()).toHaveLength(2);
  });

  it('can be discarded without saving anything', () => {
    begin({ mode: 'stopwatch' });
    discardSession();
    expect(getState().data.active).toBeNull();
    expect(sessions()).toHaveLength(0);
  });
});

describe('a countdown that reaches zero', () => {
  it('counts only its length however late it is saved, and ends when the timer did', () => {
    begin({ mode: 'countdown', targetMin: 5 });
    finishSession('', undefined, T0 + 2 * HOUR);
    const s = sessions()[0];
    expect(s.studiedMs).toBe(5 * MIN);
    expect(s.endedAt).toBe(T0 + 5 * MIN);
    expect(s.endReason).toBe('countdown_complete');
    expect(cells()).toBe(1);
  });

  it('tapping Save again, or reopening, cannot credit it twice', () => {
    const a = begin({ mode: 'countdown', targetMin: 5 });
    finishSession('', undefined, T0 + 6 * MIN);
    finishSession('', undefined, T0 + 6 * MIN + 500); // second tap
    applySyncedData((d) => ({ ...d, active: a })); // reopened with a stale copy
    finishSession('', undefined, T0 + 7 * MIN);
    expect(sessions()).toHaveLength(1);
    expect(cells()).toBe(1);
  });

  it('is saved as an ordinary finish when saved before zero', () => {
    begin({ mode: 'countdown', targetMin: 25 });
    finishSession('', undefined, T0 + 10 * MIN);
    expect(sessions()[0]).toMatchObject({ studiedMs: 10 * MIN, endReason: 'manual_finish' });
  });
});

describe('asking about a session that was left behind', () => {
  it('asks when a running session has not been seen for a while, even if the page stayed open', () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    checkForAway(T0 + 40 * MIN + 10 * MIN);
    expect(getState().away).toBeNull(); // a short gap is not worth asking about
    checkForAway(T0 + 40 * MIN + 25 * MIN);
    expect(getState().away).toEqual({ lastSeenAt: T0 + 40 * MIN });
  });

  it('does not let a heartbeat paper over a long silence, or creep forward while the question is open', () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    const back = T0 + 40 * MIN + 5 * HOUR;
    heartbeat(back); // the page woke up and its timer fired before anyone looked
    expect(getState().away).toEqual({ lastSeenAt: T0 + 40 * MIN });
    expect(getState().data.active?.lastSeenAt).toBe(T0 + 40 * MIN);
    heartbeat(back + 15_000); // still open: nothing moves
    heartbeat(back + 30_000);
    expect(getState().data.active?.lastSeenAt).toBe(T0 + 40 * MIN);
    resolveAway('save', back + 60_000);
    expect(sessions()[0].studiedMs).toBe(40 * MIN);
  });

  it('does not nag about a session that was paused on purpose', () => {
    begin({ mode: 'stopwatch' });
    pauseActive(T0 + 10 * MIN);
    checkForAway(T0 + 5 * HOUR);
    expect(getState().away).toBeNull();
  });

  it('does not ask again once answered, until another long gap', () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    const back = T0 + 40 * MIN + 5 * HOUR;
    checkForAway(back);
    expect(getState().away).not.toBeNull();
    resolveAway('continue', back);
    expect(getState().away).toBeNull();
    checkForAway(back + 5 * MIN);
    expect(getState().away).toBeNull();
    checkForAway(back + 30 * MIN);
    expect(getState().away).not.toBeNull();
  });
});

describe('saving a forgotten session', () => {
  const forgotten = (config: TimerConfig, seenAfterMin: number) => {
    begin(config);
    beatUntil(seenAfterMin);
  };

  it('credits only what Hexagon saw, however long it was left', () => {
    forgotten({ mode: 'stopwatch' }, 40);
    const saved = resolveAway('save', T0 + 10 * HOUR);
    expect(saved).toBe(true);
    const s = sessions()[0];
    expect(s.studiedMs).toBe(40 * MIN);
    expect(s.endedAt).toBe(T0 + 40 * MIN);
    expect(s).toMatchObject({ endReason: 'recovery_save', recovered: true, recoveryChoice: 'save' });
    expect(cells()).toBe(8);
  });

  it('adds the time away only when the student says so, and only up to the limit', () => {
    forgotten({ mode: 'stopwatch' }, 40);
    resolveAway('save_counting_away', T0 + 40 * MIN + 90 * MIN);
    expect(sessions()[0]).toMatchObject({ studiedMs: 130 * MIN, recovered: true, recoveryChoice: 'save_counting_away', endReason: 'recovery_save' });
  });

  it('falls back to the seen time when the gap is too long to take on trust', () => {
    forgotten({ mode: 'stopwatch' }, 40);
    resolveAway('save_counting_away', T0 + 10 * HOUR);
    expect(sessions()[0]).toMatchObject({ studiedMs: 40 * MIN, recoveryChoice: 'save' });
  });

  it('gives a countdown that ran out while away its full length only on request', () => {
    forgotten({ mode: 'countdown', targetMin: 25 }, 1);
    resolveAway('save_counting_away', T0 + 3 * HOUR);
    expect(sessions()[0]).toMatchObject({ studiedMs: 25 * MIN, endedAt: T0 + 25 * MIN, recoveryChoice: 'save_counting_away', endReason: 'recovery_save' });
  });

  it('gives that countdown only what was seen otherwise', () => {
    forgotten({ mode: 'countdown', targetMin: 25 }, 1);
    resolveAway('save', T0 + 3 * HOUR);
    expect(sessions()[0]).toMatchObject({ studiedMs: MIN, recoveryChoice: 'save' });
  });

  it('cannot be saved, or credited, a second time', () => {
    forgotten({ mode: 'stopwatch' }, 40);
    expect(resolveAway('save', T0 + 10 * HOUR)).toBe(true);
    expect(resolveAway('save', T0 + 10 * HOUR)).toBe(false);
    expect(resolveAway('save_counting_away', T0 + 10 * HOUR)).toBe(false);
    expect(sessions()).toHaveLength(1);
    expect(cells()).toBe(8);
  });

  it('can be thrown away', () => {
    forgotten({ mode: 'stopwatch' }, 40);
    expect(resolveAway('discard', T0 + 10 * HOUR)).toBe(false);
    expect(getState().data.active).toBeNull();
    expect(sessions()).toHaveLength(0);
  });
});

describe('carrying on after being away', () => {
  it('does not count the time nobody saw, and marks the session as one that was recovered', () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    const back = T0 + 40 * MIN + 5 * HOUR;
    resolveAway('continue', back);
    finishSession('', undefined, back + 20 * MIN);
    expect(sessions()[0]).toMatchObject({ studiedMs: 60 * MIN, endReason: 'manual_finish', recovered: true, recoveryChoice: 'continue' });
  });

  it('counts the time away too when the student says so and it is within the limit', () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    const back = T0 + 40 * MIN + 60 * MIN;
    resolveAway('continue_counting_away', back);
    finishSession('', undefined, back + 10 * MIN);
    expect(sessions()[0]).toMatchObject({ studiedMs: 110 * MIN, recovered: true, recoveryChoice: 'continue_counting_away' });
  });

  it('refuses to count a gap beyond the limit, even when asked', () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    const back = T0 + 40 * MIN + 6 * HOUR;
    resolveAway('continue_counting_away', back);
    finishSession('', undefined, back + 10 * MIN);
    expect(sessions()[0]).toMatchObject({ studiedMs: 50 * MIN, recoveryChoice: 'continue' });
  });

  it('keeps a paused session paused', () => {
    begin({ mode: 'stopwatch' });
    pauseActive(T0 + 8 * MIN);
    resolveAway('continue', T0 + 5 * HOUR);
    expect(getState().data.active?.resumedAt).toBeNull();
    finishSession('', undefined, T0 + 6 * HOUR);
    expect(sessions()[0].studiedMs).toBe(8 * MIN);
  });

  it('cannot carry on a countdown that has run out: asking to just saves what was seen', () => {
    begin({ mode: 'countdown', targetMin: 5 });
    beatUntil(1);
    resolveAway('continue', T0 + 3 * HOUR);
    expect(getState().data.active).toBeNull();
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0]).toMatchObject({ studiedMs: MIN, recoveryChoice: 'save', endReason: 'recovery_save' });
  });
});

describe('reopening the app', () => {
  it('restores an open session exactly, including what was chosen when it was left behind', () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    resolveAway('continue', T0 + 5 * HOUR);
    const copy = parseAppData(JSON.parse(JSON.stringify(getState().data)));
    expect(copy?.active).toEqual(getState().data.active);
    expect(copy?.active?.recovery).toMatchObject({ choice: 'continue' });
  });

  it('keeps how saved sessions ended, and reads older sessions without any of it', () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    resolveAway('save', T0 + 10 * HOUR);
    const saved = JSON.parse(JSON.stringify(getState().data));
    saved.sessions.push({ id: 'old', subjectId, topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt: 1, endedAt: 2 * MIN, studiedMs: MIN, breakMs: 0, friendIds: [] });
    const copy = parseAppData(saved);
    expect(copy?.sessions[0]).toMatchObject({ endReason: 'recovery_save', recovered: true, recoveryChoice: 'save' });
    const old = copy?.sessions.find((x) => x.id === 'old');
    expect(old).toBeDefined();
    expect(old?.endReason).toBeUndefined();
    expect(old?.recovered).toBeUndefined();
  });

  it('ignores values it does not know instead of keeping them', () => {
    const raw = JSON.parse(JSON.stringify(getState().data));
    raw.sessions.push({ id: 'x', subjectId, startedAt: 1, endedAt: 2, studiedMs: 1, endReason: 'whatever', recoveryChoice: 'nope', recovered: 'yes' });
    const s = parseAppData(raw)?.sessions.find((x) => x.id === 'x');
    expect(s).toBeDefined();
    expect(s?.endReason).toBeUndefined();
    expect(s?.recoveryChoice).toBeUndefined();
    expect(s?.recovered).toBeUndefined();
  });
});
