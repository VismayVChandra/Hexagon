import { beforeEach, describe, expect, it } from 'vitest';
import { addSubject, applySyncedData, checkForAway, discardSession, finishSession, getState, heartbeat, initStore, noteCountdownComplete, pauseActive, resolveAway, resumeActive, startSession, updateSettings } from './store';
import { createTimerTracker, eventIdFor, useTrackerForTests, type TimerEvent } from '../cloud/timerEvents';
import { MIN } from '../lib/time';
import type { EntryPoint, TimerConfig } from '../types';

const T0 = Date.UTC(2026, 11, 2, 10, 0, 0);
const HOUR = 60 * MIN;
let subjectId = '';
let sent: TimerEvent[] = [];

const settle = () => new Promise<void>((r) => setTimeout(r, 0));
const begin = (config: TimerConfig, entry?: EntryPoint, at = T0) => {
  const r = startSession({ subjectId, topic: 'Private topic', goal: 'Private goal', config, friendIds: [], entry }, at);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const beatUntil = (min: number) => {
  for (let m = 10; m <= min; m += 10) heartbeat(T0 + m * MIN);
  if (min % 10 !== 0) heartbeat(T0 + min * MIN);
};
const names = () => sent.map((e) => e.name).filter((n) => n !== 'study_session_heartbeat');
const of = (name: string) => sent.filter((e) => e.name === name);

beforeEach(async () => {
  await initStore();
  const r = addSubject('Physics');
  if (!r.ok) throw new Error(r.error);
  subjectId = r.value.id;
  sent = [];
  const tracker = createTimerTracker({ storage: null, uuid: (() => { let i = 0; return () => `rnd-${++i}`; })(), isEnabled: () => true, deviceId: () => 'device-1', now: () => T0 });
  tracker.attach({ logTimerEvent: async (_d, e) => void sent.push(e) });
  useTrackerForTests(tracker);
});

describe('starting', () => {
  it('records the start with the mode, planned length and where it was started from', async () => {
    const a = begin({ mode: 'countdown', targetMin: 5 }, 'welcome_quick_start');
    await settle();
    expect(of('study_session_started')).toHaveLength(1);
    expect(of('study_session_started')[0]).toMatchObject({ sessionId: a.id, timerMode: 'countdown', plannedMs: 5 * MIN, entryPoint: 'welcome_quick_start', status: 'running', startedAt: T0, lastHeartbeatAt: T0 });
    expect(of('study_session_started')[0].id).toBe(eventIdFor(a.id, 'study_session_started', '1'));
  });

  it('keeps the entry point on the open session so it survives a reload', () => {
    const a = begin({ mode: 'stopwatch' }, 'home_subject');
    expect(getState().data.active?.entry).toBe('home_subject');
    expect(a.entry).toBe('home_subject');
  });

  it('does not record a second start when one is already open', async () => {
    begin({ mode: 'stopwatch' });
    const second = startSession({ subjectId, topic: '', goal: '', config: { mode: 'stopwatch' }, friendIds: [] }, T0 + MIN);
    expect(second.ok).toBe(false);
    await settle();
    expect(of('study_session_started')).toHaveLength(1);
  });
});

describe('pausing and resuming', () => {
  it('records a pause and a resume by the student, and not the finish sheet holding the clock', async () => {
    begin({ mode: 'stopwatch' });
    pauseActive(T0 + 10 * MIN);
    resumeActive(T0 + 12 * MIN);
    pauseActive(T0 + 20 * MIN, { silent: true }); // the finish sheet opening
    resumeActive(T0 + 21 * MIN, { silent: true });
    await settle();
    expect(of('study_session_paused')).toHaveLength(1);
    expect(of('study_session_resumed')).toHaveLength(1);
    expect(of('study_session_paused')[0]).toMatchObject({ status: 'paused', focusedMs: 10 * MIN });
    expect(of('study_session_resumed')[0].status).toBe('running');
  });

  it('does not record a pause when nothing was running, or a resume when nothing was paused', async () => {
    begin({ mode: 'stopwatch' });
    resumeActive(T0 + MIN);
    pauseActive(T0 + 2 * MIN);
    pauseActive(T0 + 3 * MIN);
    await settle();
    expect(of('study_session_resumed')).toHaveLength(0);
    expect(of('study_session_paused')).toHaveLength(1);
  });
});

describe('staying alive', () => {
  it('sends a heartbeat event about every five minutes, not every few seconds', async () => {
    begin({ mode: 'stopwatch' });
    for (let s = 15; s <= 17 * 60; s += 15) heartbeat(T0 + s * 1000); // 17 minutes of 15-second beats
    await settle();
    expect(of('study_session_heartbeat').length).toBeGreaterThanOrEqual(2);
    expect(of('study_session_heartbeat').length).toBeLessThanOrEqual(4);
    expect(of('study_session_heartbeat')[0].lastHeartbeatAt).toBeGreaterThan(T0);
  });
});

describe('finishing', () => {
  it('records a finish by hand and the save, with the credited time', async () => {
    const a = begin({ mode: 'stopwatch' }, 'study_tab');
    finishSession('private notes', undefined, T0 + 30 * MIN);
    await settle();
    expect(names()).toEqual(['study_session_started', 'study_session_manual_finished', 'study_session_saved']);
    const saved = of('study_session_saved')[0];
    expect(saved).toMatchObject({ sessionId: a.id, focusedMs: 30 * MIN, endReason: 'manual_finish', status: 'completed', entryPoint: 'study_tab', timerMode: 'stopwatch' });
    expect(saved.recovered).toBeUndefined();
    expect(of('study_session_manual_finished')[0]).toMatchObject({ endReason: 'manual_finish', focusedMs: 30 * MIN });
  });

  it('records a countdown that ran out at the moment it did, and saves it as a natural end', async () => {
    const a = begin({ mode: 'countdown', targetMin: 5 });
    finishSession('', undefined, T0 + 2 * HOUR);
    await settle();
    expect(names()).toEqual(['study_session_started', 'study_session_countdown_completed', 'study_session_saved']);
    expect(of('study_session_countdown_completed')[0]).toMatchObject({ sessionId: a.id, createdAt: T0 + 5 * MIN, endedAt: T0 + 5 * MIN, focusedMs: 5 * MIN });
    expect(of('study_session_saved')[0]).toMatchObject({ endReason: 'countdown_complete', focusedMs: 5 * MIN, endedAt: T0 + 5 * MIN });
    expect(of('study_session_manual_finished')).toHaveLength(0);
  });

  it('notes a countdown reaching zero once, however often it is noticed, even if it is never saved', async () => {
    const a = begin({ mode: 'countdown', targetMin: 5 });
    noteCountdownComplete(T0 + 4 * MIN); // not yet
    noteCountdownComplete(T0 + 6 * MIN);
    noteCountdownComplete(T0 + 7 * MIN);
    await settle();
    expect(of('study_session_countdown_completed').length).toBeGreaterThanOrEqual(1);
    expect(new Set(of('study_session_countdown_completed').map((e) => e.id)).size).toBe(1); // however many times it was noticed, it is one event to the server
    expect(a.id).toBeTruthy();
  });

  it('records throwing a session away', async () => {
    const a = begin({ mode: 'stopwatch' });
    discardSession();
    await settle();
    expect(names()).toEqual(['study_session_started', 'study_session_abandoned']);
    expect(of('study_session_abandoned')[0]).toMatchObject({ sessionId: a.id, endReason: 'discarded', status: 'abandoned' });
  });

  it('notes a second attempt to save a session on its own, and does not save or credit it again', async () => {
    const a = begin({ mode: 'stopwatch' });
    finishSession('', undefined, T0 + 30 * MIN);
    applySyncedData((d) => ({ ...d, active: a })); // a stale copy comes back
    finishSession('', undefined, T0 + 60 * MIN);
    await settle();
    const saves = of('study_session_saved');
    expect(saves).toHaveLength(2);
    expect(saves.filter((e) => e.duplicateBlocked)).toHaveLength(1);
    expect(saves.filter((e) => !e.duplicateBlocked)).toHaveLength(1);
    expect(getState().data.sessions).toHaveLength(1);
  });
});

describe('a session left behind', () => {
  it('records that it was asked about, what was chosen, and how it ended, with the same session id throughout', async () => {
    const a = begin({ mode: 'stopwatch' }, 'home_subject');
    beatUntil(40);
    const back = T0 + 40 * MIN + 5 * HOUR;
    checkForAway(back);
    checkForAway(back + 1000); // already showing: not asked twice
    resolveAway('save', back + 5000);
    await settle();
    expect(names()).toEqual(['study_session_started', 'study_session_recovery_shown', 'study_session_recovery_selected', 'study_session_saved']);
    expect(of('study_session_recovery_shown')[0]).toMatchObject({ sessionId: a.id, awayMs: 5 * HOUR, lastHeartbeatAt: T0 + 40 * MIN });
    expect(of('study_session_recovery_selected')[0]).toMatchObject({ recoveryChoice: 'save', recovered: true });
    expect(of('study_session_saved')[0]).toMatchObject({ endReason: 'recovery_save', recovered: true, recoveryChoice: 'save', status: 'recovered', focusedMs: 40 * MIN });
    for (const e of sent) expect(e.sessionId).toBe(a.id);
  });

  it('records the choice that actually happened when a request had to fall back', async () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    resolveAway('save_counting_away', T0 + 40 * MIN + 10 * HOUR); // too long to take on trust
    await settle();
    expect(of('study_session_recovery_selected')[0].recoveryChoice).toBe('save');
  });

  it('records carrying on and a later finish as a recovered session finished by hand', async () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    const back = T0 + 40 * MIN + 5 * HOUR;
    resolveAway('continue', back);
    finishSession('', undefined, back + 20 * MIN);
    await settle();
    expect(of('study_session_recovery_selected')[0].recoveryChoice).toBe('continue');
    expect(of('study_session_manual_finished')).toHaveLength(1);
    expect(of('study_session_saved')[0]).toMatchObject({ endReason: 'manual_finish', recovered: true, recoveryChoice: 'continue', status: 'recovered', focusedMs: 60 * MIN });
  });

  it('records throwing it away on return as both a choice and an abandoned session', async () => {
    begin({ mode: 'stopwatch' });
    beatUntil(40);
    resolveAway('discard', T0 + 40 * MIN + 5 * HOUR);
    await settle();
    expect(of('study_session_recovery_selected')[0].recoveryChoice).toBe('discard');
    expect(of('study_session_abandoned')).toHaveLength(1);
  });

  it('records a countdown that ran out while away as reaching zero as well as being asked about', async () => {
    begin({ mode: 'countdown', targetMin: 25 });
    beatUntil(1);
    resolveAway('save_counting_away', T0 + 3 * HOUR);
    await settle();
    expect(names()).toContain('study_session_countdown_completed');
    expect(of('study_session_saved')[0]).toMatchObject({ endReason: 'recovery_save', recoveryChoice: 'save_counting_away', focusedMs: 25 * MIN });
  });
});

describe('privacy', () => {
  it('records nothing when usage counts are switched off', async () => {
    updateSettings({ analytics: false });
    begin({ mode: 'stopwatch' });
    pauseActive(T0 + 5 * MIN);
    finishSession('', undefined, T0 + 10 * MIN);
    await settle();
    expect(sent).toHaveLength(0);
  });

  it('never sends the subject, topic, goal, notes or any name', async () => {
    begin({ mode: 'stopwatch' }, 'study_tab');
    finishSession('Private notes about my exam', undefined, T0 + 30 * MIN);
    await settle();
    const all = JSON.stringify(sent);
    expect(all).not.toMatch(/Private|Physics|notes about/i);
    expect(sent.length).toBeGreaterThan(0);
  });
});
