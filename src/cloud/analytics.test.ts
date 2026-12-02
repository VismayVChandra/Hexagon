import { describe, expect, it } from 'vitest';
import { createTracker, type AnalyticsEvent, type EventSink } from './analytics';
import { parseAdminStats, pct, sumDaily, visitorFunnel } from './adminStats';

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  };
}

function fakeSink(fail = false) {
  const sent: { device: string; name: AnalyticsEvent }[] = [];
  const forgotten: string[] = [];
  const sink: EventSink & { fail: boolean } = {
    fail,
    async logEvent(device, name) {
      if (sink.fail) throw new Error('offline');
      sent.push({ device, name });
    },
    async forgetDevice(device) {
      if (sink.fail) throw new Error('offline');
      forgotten.push(device);
    },
  };
  return { sink, sent, forgotten };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('anonymous usage counts', () => {
  it('sends only known event names, tagged with one stable random device id', async () => {
    const storage = fakeStorage();
    const { sink, sent } = fakeSink();
    let n = 0;
    const t = createTracker({ storage, isEnabled: () => true, uuid: () => `id-${++n}` });
    t.attach(sink);
    t.track('app_open');
    t.track('session_start');
    t.track('nonsense' as AnalyticsEvent);
    await tick();
    await tick();
    expect(sent.map((e) => e.name)).toEqual(['app_open', 'session_start']);
    expect(new Set(sent.map((e) => e.device)).size).toBe(1);
    expect(storage.getItem('hexagon.device')).toBe(sent[0].device);
    expect(n).toBe(1);
  });

  it('records nothing while switched off', async () => {
    const { sink, sent } = fakeSink();
    const t = createTracker({ storage: fakeStorage(), isEnabled: () => false, uuid: () => 'x' });
    t.attach(sink);
    t.track('app_open');
    await tick();
    expect(sent).toHaveLength(0);
    expect(t.pending()).toBe(0);
  });

  it('keeps events while offline or before the server is connected, then sends them', async () => {
    const storage = fakeStorage();
    const t = createTracker({ storage, isEnabled: () => true, uuid: () => 'dev' });
    t.track('app_open');
    t.track('session_start');
    expect(t.pending()).toBe(2);
    expect(JSON.parse(storage.getItem('hexagon.events') ?? '[]')).toEqual(['app_open', 'session_start']);
    const { sink, sent } = fakeSink();
    t.attach(sink);
    await tick();
    await tick();
    expect(sent).toHaveLength(2);
    expect(t.pending()).toBe(0);
    expect(storage.getItem('hexagon.events')).toBeNull();
  });

  it('backs off after a failed send and keeps the event for later', async () => {
    let clock = 1000;
    const { sink, sent } = fakeSink(true);
    const t = createTracker({ storage: fakeStorage(), isEnabled: () => true, uuid: () => 'dev', now: () => clock, retryMs: 60_000 });
    t.attach(sink);
    t.track('app_open');
    await tick();
    expect(t.pending()).toBe(1);
    sink.fail = false;
    t.track('session_start'); // too soon: still waiting out the back-off
    await tick();
    expect(sent).toHaveLength(0);
    clock += 61_000;
    t.track('session_finish');
    await tick();
    await tick();
    expect(sent.map((e) => e.name)).toEqual(['app_open', 'session_start', 'session_finish']);
  });

  it('caps what it keeps while waiting', () => {
    const t = createTracker({ storage: fakeStorage(), isEnabled: () => true, uuid: () => 'dev', maxQueue: 5 });
    for (let i = 0; i < 20; i++) t.track('app_open');
    expect(t.pending()).toBe(5);
  });

  it('opting out clears the queue, forgets the device id and asks the server to delete its events', async () => {
    const storage = fakeStorage();
    const { sink, forgotten } = fakeSink();
    const t = createTracker({ storage, isEnabled: () => true, uuid: () => 'dev-1' });
    t.deviceId(); // a device id exists once something has been sent from this device
    t.track('app_open');
    expect(storage.getItem('hexagon.device')).toBe('dev-1');
    t.attach(sink);
    t.optOut();
    await tick();
    await tick();
    expect(storage.getItem('hexagon.device')).toBeNull();
    expect(storage.getItem('hexagon.events')).toBeNull();
    expect(forgotten).toEqual(['dev-1']);
    expect(storage.getItem('hexagon.forget')).toBeNull();
  });

  it('remembers a pending "forget me" until the server can be reached', async () => {
    const storage = fakeStorage();
    const t = createTracker({ storage, isEnabled: () => true, uuid: () => 'dev-2' });
    t.deviceId();
    t.optOut(); // no server connected yet
    expect(JSON.parse(storage.getItem('hexagon.forget') ?? '[]')).toEqual(['dev-2']);
    const { sink, forgotten } = fakeSink();
    t.attach(sink);
    await tick();
    await tick();
    expect(forgotten).toEqual(['dev-2']);
  });

  it('still works when storage is unavailable', async () => {
    const { sink, sent } = fakeSink();
    const t = createTracker({ storage: null, isEnabled: () => true, uuid: () => 'mem' });
    t.attach(sink);
    t.track('app_open');
    t.track('app_open');
    await tick();
    await tick();
    expect(sent.map((e) => e.device)).toEqual(['mem', 'mem']);
  });
});

describe('dashboard numbers', () => {
  it('turns a missing or odd response into complete, safe numbers', () => {
    const empty = parseAdminStats(null);
    expect(empty.overview.visitorsTotal).toBe(0);
    expect(empty.accounts.recent).toEqual([]);
    expect(empty.daily).toEqual([]);
    const odd = parseAdminStats({ overview: { visitors_total: '12', started_studying: -4, cars_built: 'x' }, accounts: { total: 3.6, recent: [{ email: 'a***@b.c', confirmed: true }] }, daily: [{ day: '2026-11-27', visitors: 5 }] });
    expect(odd.overview.visitorsTotal).toBe(12);
    expect(odd.overview.startedStudying).toBe(0);
    expect(odd.overview.carsBuilt).toBe(0);
    expect(odd.accounts.total).toBe(4);
    expect(odd.accounts.recent[0]).toMatchObject({ email: 'a***@b.c', confirmed: true, named: false, friends: 0 });
    expect(odd.daily[0]).toMatchObject({ day: '2026-11-27', visitors: 5, signups: 0 });
  });

  it('reads the friend-profile and welcome numbers, and defaults them to zero from an older server', () => {
    const none = parseAdminStats({ overview: {}, accounts: {} });
    expect(none.overview.welcomed).toBe(0);
    expect(none.accounts).toMatchObject({ sharingShowcase: 0, showcasePublished: 0, carLikes: 0, carsLiked: 0, cheers: 0 });
    const s = parseAdminStats({ overview: { welcomed: '7' }, accounts: { sharing_showcase: 5, showcase_published: 3, car_likes: 12, cars_liked: 4, cheers: 2 } });
    expect(s.overview.welcomed).toBe(7);
    expect(s.accounts).toMatchObject({ sharingShowcase: 5, showcasePublished: 3, carLikes: 12, carsLiked: 4, cheers: 2 });
  });

  it('works out percentages without dividing by zero or going over 100', () => {
    expect(pct(1, 0)).toBe(0);
    expect(pct(1, 3)).toBe(33);
    expect(pct(9, 3)).toBe(100);
  });

  it('builds the visitor funnel against all visitors', () => {
    const o = parseAdminStats({ overview: { visitors_total: 200, welcomed: 150, returning_visitors: 80, started_studying: 120, finished_session: 90, signed_in_devices: 40, friend_devices: 20 } }).overview;
    const steps = visitorFunnel(o);
    expect(steps.map((s) => s.id)).toEqual(['open', 'interact', 'shown', 'welcome', 'return', 'start', 'finish', 'login', 'friend']);
    expect(steps.map((s) => s.share)).toEqual([100, 0, 0, 75, 40, 60, 45, 20, 10]);
    const withFirstRun = visitorFunnel(parseAdminStats({ overview: { visitors_total: 100, interacted: 60, welcome_shown: 30, welcomed: 20 } }).overview);
    expect(withFirstRun.slice(0, 4).map((s) => s.count)).toEqual([100, 60, 30, 20]);
  });

  it('adds up a daily series', () => {
    const s = parseAdminStats({ daily: [{ day: '2026-11-26', visitors: 4, signups: 1 }, { day: '2026-11-27', visitors: 6, signups: 2 }] });
    expect(sumDaily(s.daily, 'visitors')).toBe(10);
    expect(sumDaily(s.daily, 'signups')).toBe(3);
  });
});

describe('sending the welcome name', () => {
  function setup(enabled = true) {
    const log: string[] = [];
    const store = new Map<string, string>();
    const sink = {
      logEvent: async (_d: string, n: string) => void log.push(`event:${n}`),
      forgetDevice: async () => void log.push('forget'),
      setVisitorName: async (_d: string, n: string) => void log.push(`name:${n}`),
    };
    const t = createTracker({ storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) }, isEnabled: () => enabled, uuid: () => 'dev-1' });
    return { t, sink, log, store };
  }

  it('sends the name after the events, once', async () => {
    const { t, sink, log } = setup();
    t.attach(sink);
    t.track('welcome_done');
    t.setName('  Chandra  ');
    await t.flush();
    expect(log).toEqual(['event:welcome_done', 'name:Chandra']);
    await t.flush();
    expect(log).toHaveLength(2);
  });

  it('keeps the name until a server is connected', async () => {
    const { t, sink, log } = setup();
    t.setName('Chandra');
    expect(log).toEqual([]);
    t.attach(sink);
    await t.flush();
    expect(log).toEqual(['name:Chandra']);
  });

  it('sends nothing when usage counts are off, and forgets a waiting name when switched off', async () => {
    const off = setup(false);
    off.t.attach(off.sink);
    off.t.setName('Chandra');
    await off.t.flush();
    expect(off.log).toEqual([]);

    const on = setup();
    on.t.setName('Chandra');
    on.t.optOut();
    on.t.attach(on.sink);
    await on.t.flush();
    expect(on.log).not.toContain('name:Chandra');
  });

  it('ignores a blank name and trims a long one to 30 characters', async () => {
    const { t, sink, log } = setup();
    t.attach(sink);
    t.setName('   ');
    await t.flush();
    expect(log).toEqual([]);
    t.setName('x'.repeat(50));
    await t.flush();
    expect(log).toEqual([`name:${'x'.repeat(30)}`]);
  });
});
