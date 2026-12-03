import { beforeEach, describe, expect, it } from 'vitest';
import { TIMER_EVENT_NAMES, createTimerTracker, eventIdFor, reportSessionSync, toWire, useTrackerForTests, type TimerEvent, type TimerSink, type TimerTracker } from './timerEvents';
import type { StudySession } from '../types';

class Store {
  private m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}

const settle = () => new Promise<void>((r) => setTimeout(r, 0));
let clock = 1_000_000;
let n = 0;

function setup(over: { store?: Store; enabled?: () => boolean; maxQueue?: number; maxAttempts?: number } = {}) {
  const sent: TimerEvent[] = [];
  const sink: TimerSink & { fail: null | 'network' | 'server' } = {
    fail: null,
    async logTimerEvent(_device, e) {
      if (sink.fail) throw Object.assign(new Error('x'), { kind: sink.fail });
      sent.push(e);
    },
  };
  const store = over.store ?? new Store();
  const tracker = createTimerTracker({ storage: store, uuid: () => `id-${++n}`, isEnabled: over.enabled ?? (() => true), deviceId: () => 'device-1', now: () => clock, retryMs: 1000, maxQueue: over.maxQueue, maxAttempts: over.maxAttempts });
  return { tracker, sink, sent, store };
}

beforeEach(() => {
  clock = 1_000_000;
  n = 0;
});

describe('the queue of timer events', () => {
  it('sends an event with its session id and what it says, and then forgets it', async () => {
    const { tracker, sink, sent } = setup();
    tracker.attach(sink);
    tracker.track({ name: 'study_session_started', sessionId: 'ses_1', timerMode: 'countdown', plannedMs: 300_000, entryPoint: 'welcome_quick_start', status: 'running' });
    await settle();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ name: 'study_session_started', sessionId: 'ses_1', timerMode: 'countdown', plannedMs: 300_000, entryPoint: 'welcome_quick_start', createdAt: clock });
    expect(tracker.pending()).toBe(0);
  });

  it('gives something that can only happen once per session the same id every time, so noticing it twice is one event', async () => {
    const { tracker, sink, sent } = setup();
    tracker.track({ name: 'study_session_saved', sessionId: 'ses_1', once: '1' });
    tracker.track({ name: 'study_session_saved', sessionId: 'ses_1', once: '1' });
    expect(tracker.pending()).toBe(1);
    tracker.attach(sink);
    await settle();
    tracker.track({ name: 'study_session_saved', sessionId: 'ses_1', once: '1' });
    await settle();
    expect(sent.map((e) => e.id)).toEqual([eventIdFor('ses_1', 'study_session_saved', '1'), eventIdFor('ses_1', 'study_session_saved', '1')]);
    expect(new Set(sent.map((e) => e.id)).size).toBe(1); // the server drops the second by id
  });

  it('gives events without a "once" their own ids', () => {
    const { tracker } = setup();
    tracker.track({ name: 'study_session_paused', sessionId: 'ses_1' });
    tracker.track({ name: 'study_session_paused', sessionId: 'ses_1' });
    expect(tracker.pending()).toBe(2);
  });

  it('keeps events while offline and sends them in order, once, when the connection returns', async () => {
    const { tracker, sink, sent } = setup();
    sink.fail = 'network';
    tracker.attach(sink);
    tracker.track({ name: 'study_session_started', sessionId: 'a', once: '1' });
    tracker.track({ name: 'study_session_saved', sessionId: 'a', once: '1' });
    await settle();
    expect(sent).toHaveLength(0);
    expect(tracker.pending()).toBe(2);
    sink.fail = null;
    clock += 500; // too soon: it waits out the retry gap
    await tracker.flush();
    expect(sent).toHaveLength(0);
    clock += 1000;
    await tracker.flush();
    expect(sent.map((e) => e.name)).toEqual(['study_session_started', 'study_session_saved']);
    expect(tracker.pending()).toBe(0);
    await tracker.flush();
    expect(sent).toHaveLength(2);
  });

  it('survives closing the app: the queue is restored and sent next time', async () => {
    const store = new Store();
    const first = setup({ store });
    first.tracker.track({ name: 'study_session_started', sessionId: 'a', once: '1' }); // no server yet
    expect(first.tracker.pending()).toBe(1);
    const second = setup({ store });
    expect(second.tracker.pending()).toBe(1);
    second.tracker.attach(second.sink);
    await settle();
    expect(second.sent.map((e) => e.sessionId)).toEqual(['a']);
  });

  it('drops an event the server keeps refusing for another reason, after a few tries, without blocking the rest', async () => {
    const { tracker, sink, sent } = setup({ maxAttempts: 3 });
    sink.fail = 'server';
    tracker.attach(sink);
    tracker.track({ name: 'study_session_started', sessionId: 'a', once: '1' });
    tracker.track({ name: 'study_session_saved', sessionId: 'a', once: '1' });
    await settle();
    for (let i = 0; i < 3; i++) {
      clock += 2000;
      await tracker.flush();
    }
    sink.fail = null;
    clock += 2000;
    await tracker.flush();
    expect(sent.map((e) => e.name)).toEqual(['study_session_saved']);
    expect(tracker.pending()).toBe(0);
  });

  it('records nothing while usage counts are off, and forgets what was waiting when they are switched off', async () => {
    let on = true;
    const { tracker, sink, sent } = setup({ enabled: () => on });
    tracker.track({ name: 'study_session_started', sessionId: 'a', once: '1' });
    expect(tracker.pending()).toBe(1);
    on = false;
    tracker.clear();
    tracker.track({ name: 'study_session_saved', sessionId: 'a', once: '1' });
    expect(tracker.pending()).toBe(0);
    tracker.attach(sink);
    await settle();
    expect(sent).toHaveLength(0);
  });

  it('when too many are waiting, drops heartbeats before anything else', () => {
    const { tracker } = setup({ maxQueue: 4 });
    tracker.track({ name: 'study_session_started', sessionId: 'a', once: '1' });
    tracker.track({ name: 'study_session_heartbeat', sessionId: 'a' });
    tracker.track({ name: 'study_session_paused', sessionId: 'a' });
    tracker.track({ name: 'study_session_heartbeat', sessionId: 'a' });
    tracker.track({ name: 'study_session_saved', sessionId: 'a', once: '1' });
    const names = tracker.waiting().map((e) => e.name);
    expect(names).toHaveLength(4);
    expect(names.filter((x) => x === 'study_session_heartbeat')).toHaveLength(1);
    expect(names).toContain('study_session_started');
    expect(names).toContain('study_session_saved');
  });

  it('never throws, whatever the storage or server does', async () => {
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('no'); } };
    const tracker = createTimerTracker({ storage: broken, uuid: () => 'x', isEnabled: () => true, deviceId: () => 'd' });
    expect(() => tracker.track({ name: 'study_session_started', sessionId: 'a' })).not.toThrow();
    tracker.attach({ logTimerEvent: () => { throw new Error('boom'); } });
    await settle();
    expect(() => tracker.clear()).not.toThrow();
  });
});

describe('what is sent', () => {
  it('has only ids, times, lengths and fixed words', () => {
    const e: TimerEvent = { id: 'i', name: 'study_session_saved', sessionId: 's', createdAt: 5, startedAt: 1, endedAt: 4, timerMode: 'stopwatch', plannedMs: undefined, focusedMs: 3, endReason: 'manual_finish', recovered: false, entryPoint: 'study_tab', status: 'completed', lastHeartbeatAt: 4, awayMs: 0 };
    const wire = toWire(e);
    expect(Object.keys(wire).sort()).toEqual(
      ['event_id', 'name', 'session_id', 'created_at', 'started_at', 'ended_at', 'timer_mode', 'planned_duration', 'actual_focused_duration', 'end_reason', 'recovery_flag', 'recovery_choice', 'entry_point', 'session_status', 'last_heartbeat_at', 'away_ms', 'duplicate_blocked'].sort(),
    );
    expect(JSON.stringify(wire)).not.toMatch(/subject|topic|notes|email/i);
    expect(wire).toMatchObject({ event_id: 'i', session_id: 's', actual_focused_duration: 3, end_reason: 'manual_finish' });
  });

  it('has twelve event names, all fixed', () => {
    expect(TIMER_EVENT_NAMES).toHaveLength(12);
    expect(new Set(TIMER_EVENT_NAMES).size).toBe(12);
    for (const n of TIMER_EVENT_NAMES) expect(n).toMatch(/^study_session_[a-z_]+$/);
  });

  it('makes ids that look like UUIDs, and the same inputs always make the same one', () => {
    const a = eventIdFor('ses_1', 'study_session_saved', '1');
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(eventIdFor('ses_1', 'study_session_saved', '1')).toBe(a);
    expect(eventIdFor('ses_2', 'study_session_saved', '1')).not.toBe(a);
    expect(eventIdFor('ses_1', 'study_session_started', '1')).not.toBe(a);
    expect(eventIdFor('ses_1', 'study_session_saved', '2')).not.toBe(a);
  });
});

describe('telling the trail whether saved sessions reached the account', () => {
  let tracker: TimerTracker;
  const NOW = 10_000_000_000;
  const session = (id: string, over: Partial<StudySession> = {}): StudySession => ({ id, subjectId: 's', topic: 'secret topic', goal: '', notes: 'secret notes', mode: 'stopwatch', startedAt: NOW - 3_600_000, endedAt: NOW - 1000, studiedMs: 1_800_000, breakMs: 0, friendIds: [], ...over });
  beforeEach(() => {
    tracker = createTimerTracker({ storage: new Store(), uuid: () => `id-${++n}`, isEnabled: () => true, deviceId: () => 'd', now: () => NOW });
    useTrackerForTests(tracker);
  });

  it('reports only recent timed sessions the account did not have yet, once each, without private details', () => {
    reportSessionSync('succeeded', [session('new'), session('known'), session('old', { endedAt: NOW - 10 * 86_400_000 }), session('manual', { manual: true }), session('demo', { demo: true })], [session('known')], NOW);
    reportSessionSync('succeeded', [session('new')], [], NOW); // the same thing again
    const w = tracker.waiting();
    expect(w.map((e) => e.sessionId)).toEqual(['new']);
    expect(w[0]).toMatchObject({ name: 'study_session_sync_succeeded', timerMode: 'stopwatch', focusedMs: 1_800_000 });
    expect(JSON.stringify(w)).not.toMatch(/secret/);
  });

  it('reports a failure at most once an hour for the same session, and again after that', () => {
    reportSessionSync('failed', [session('a')], [], NOW);
    reportSessionSync('failed', [session('a')], [], NOW + 10 * 60_000);
    expect(tracker.waiting().filter((e) => e.name === 'study_session_sync_failed')).toHaveLength(1);
    reportSessionSync('failed', [session('a')], [], NOW + 61 * 60_000);
    expect(tracker.waiting().filter((e) => e.name === 'study_session_sync_failed')).toHaveLength(2);
  });

  it('says how a recovered session ended', () => {
    reportSessionSync('succeeded', [session('r', { recovered: true, recoveryChoice: 'save', endReason: 'recovery_save' })], [], NOW);
    expect(tracker.waiting()[0]).toMatchObject({ recovered: true, recoveryChoice: 'save', endReason: 'recovery_save', status: 'recovered' });
  });
});
