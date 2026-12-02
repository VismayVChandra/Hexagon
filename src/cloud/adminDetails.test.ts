import { describe, expect, it } from 'vitest';
import { ago, eventLabel, filterPeople, filterVisitors, leagueSpread, parseAdminDetails, peopleCsv, personStatus, visitorStatus, type Person, type Visitor } from './adminDetails';

const NOW = new Date('2026-12-02T12:00:00Z').getTime();
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

function person(patch: Partial<Person> = {}): Person {
  return {
    id: 'u1',
    email: 'ava@gmail.com',
    createdAt: hoursAgo(100),
    lastSignInAt: hoursAgo(5),
    confirmed: true,
    name: 'Ava',
    friendCode: '482913',
    shareStatus: true,
    shareSubject: false,
    shareHive: true,
    friends: 2,
    pending: 0,
    devices: 1,
    lastActive: hoursAgo(3),
    opens: 9,
    sessionsStarted: 4,
    sessionsFinished: 3,
    carsBuiltEvents: 1,
    activeDays: 3,
    cells: 120,
    weekCells: 40,
    cars: 2,
    showcaseAt: hoursAgo(3),
    likesReceived: 1,
    cheersReceived: 0,
    synced: false,
    ...patch,
  };
}

describe('parsing the owner view', () => {
  it('gives a complete, safe object for nothing at all', () => {
    const d = parseAdminDetails(null);
    expect(d.people).toEqual([]);
    expect(d.byHour).toHaveLength(24);
    expect(d.byWeekday).toHaveLength(7);
    expect(d.retention.activeToday).toBe(0);
    expect(d.eventsByName).toEqual({});
  });

  it('keeps the whole email and treats odd values safely', () => {
    const d = parseAdminDetails({
      events_total: '12',
      by_hour: [1, 2, 'x'],
      people: [{ id: 'a', email: 'someone@example.com', created_at: '2026-12-01T10:00:00Z', confirmed: true, name: '', cells: null, week_cells: 7, friends: '3', share_hive: true }, { id: 'b' }],
      activity: [{ at: '2026-12-02T11:00:00Z', name: 'app_open', email: null, device: 'abcd1234' }],
    });
    expect(d.eventsTotal).toBe(12);
    expect(d.byHour.slice(0, 4)).toEqual([1, 2, 0, 0]);
    expect(d.people[0]).toMatchObject({ email: 'someone@example.com', name: null, cells: null, weekCells: 7, friends: 3, shareHive: true });
    expect(d.people[1].email).toBe('(no email)');
    expect(d.activity[0]).toMatchObject({ email: null, device: 'abcd1234' });
  });
});

describe('finding people', () => {
  const people = [
    person({ id: '1', email: 'zed@gmail.com', name: 'Zed', createdAt: hoursAgo(10), cells: 5, friends: 0, friendCode: '111111', lastActive: hoursAgo(1) }),
    person({ id: '2', email: 'ava@outlook.com', name: 'Ava', createdAt: hoursAgo(50), cells: 300, friends: 4, friendCode: '482913', lastActive: hoursAgo(80) }),
    person({ id: '3', email: 'mia@gmail.com', name: null, createdAt: hoursAgo(30), cells: null, friends: 1, friendCode: null, lastActive: null }),
  ];

  it('searches email, name and friend code', () => {
    expect(filterPeople(people, 'gmail', 'newest').map((p) => p.id)).toEqual(['1', '3']);
    expect(filterPeople(people, 'AVA', 'newest').map((p) => p.id)).toEqual(['2']);
    expect(filterPeople(people, '482 913', 'newest').map((p) => p.id)).toEqual(['2']);
    expect(filterPeople(people, 'nobody', 'newest')).toEqual([]);
  });

  it('sorts as asked', () => {
    expect(filterPeople(people, '', 'newest').map((p) => p.id)).toEqual(['1', '3', '2']);
    expect(filterPeople(people, '', 'honey').map((p) => p.id)).toEqual(['2', '1', '3']);
    expect(filterPeople(people, '', 'friends').map((p) => p.id)).toEqual(['2', '3', '1']);
    expect(filterPeople(people, '', 'email').map((p) => p.email)).toEqual(['ava@outlook.com', 'mia@gmail.com', 'zed@gmail.com']);
    expect(filterPeople(people, '', 'active')[0].id).toBe('1');
  });

  it('does not change the list it was given', () => {
    const copy = [...people];
    filterPeople(people, '', 'email');
    expect(people).toEqual(copy);
  });
});

describe('plain-words status', () => {
  it('names what needs attention first', () => {
    expect(personStatus(person({ confirmed: false }), NOW).label).toBe('Email not confirmed');
    expect(personStatus(person({ name: null }), NOW).label).toBe('No friends name yet');
    expect(personStatus(person({ lastActive: null, lastSignInAt: null }), NOW).label).toBe('Never seen');
  });

  it('says how recently someone was around', () => {
    expect(personStatus(person({ lastActive: hoursAgo(3) }), NOW).label).toBe('Active today');
    expect(personStatus(person({ lastActive: hoursAgo(24 * 4), lastSignInAt: null }), NOW).label).toBe('Active this week');
    expect(personStatus(person({ lastActive: hoursAgo(24 * 15), lastSignInAt: null }), NOW).label).toBe('Quiet for a while');
    expect(personStatus(person({ lastActive: hoursAgo(24 * 60), lastSignInAt: null }), NOW).label).toBe('Gone quiet');
  });
});

describe('small helpers', () => {
  it('says how long ago in a few words', () => {
    expect(ago(null, NOW)).toBe('never');
    expect(ago(hoursAgo(0), NOW)).toBe('just now');
    expect(ago(new Date(NOW - 5 * 60_000).toISOString(), NOW)).toBe('5 min ago');
    expect(ago(hoursAgo(3), NOW)).toBe('3 h ago');
    expect(ago(hoursAgo(24), NOW)).toBe('1 day ago');
    expect(ago(hoursAgo(24 * 5), NOW)).toBe('5 days ago');
  });

  it('labels events in words', () => {
    expect(eventLabel('session_start')).toBe('Started a session');
    expect(eventLabel('something_new')).toBe('something_new');
  });

  it('counts people in each league this week and skips those who have not shared', () => {
    const spread = leagueSpread([person({ weekCells: 0 }), person({ weekCells: 40 }), person({ weekCells: 75 }), person({ weekCells: null })]);
    expect(Object.fromEntries(spread.map((s) => [s.name, s.count]))).toMatchObject({ Seed: 1, Silver: 1, Gold: 1, Bronze: 0 });
  });

  it('writes a CSV with quoting for commas and quotes', () => {
    const csv = peopleCsv([person({ name: 'Ava "A", Jr' })]);
    const [head, row] = csv.split('\n');
    expect(head.startsWith('Email,Name')).toBe(true);
    expect(row.startsWith('ava@gmail.com,"Ava ""A"", Jr"')).toBe(true);
    expect(head.split(',')).toHaveLength(20);
  });
});

function visitor(patch: Partial<Visitor> = {}): Visitor {
  return { device: 'ab12cd34', name: 'Chandra', email: null, firstSeen: hoursAgo(80), lastSeen: hoursAgo(2), opens: 4, sessionsStarted: 2, sessionsFinished: 1, carsBuilt: 0, installed: false, welcomed: true, activeDays: 2, ...patch };
}

describe('anonymous visitors', () => {
  it('parses devices safely, with or without a name', () => {
    const d = parseAdminDetails({ visitors_named: '3', visitors: [{ device: 'abcd1234', name: 'Chandra', first_seen: '2026-12-01T10:00:00Z', opens: '5', welcomed: true, sessions_started: 2 }, { device: 'ffff0000', name: '' }, 'junk'] });
    expect(d.visitorsNamed).toBe(3);
    expect(d.visitors).toHaveLength(3);
    expect(d.visitors[0]).toMatchObject({ device: 'abcd1234', name: 'Chandra', opens: 5, welcomed: true, sessionsStarted: 2, email: null });
    expect(d.visitors[1].name).toBeNull();
    expect(parseAdminDetails(null).visitors).toEqual([]);
  });

  const list = [
    visitor({ device: 'a1', name: 'Chandra', lastSeen: hoursAgo(1), sessionsFinished: 3, opens: 9 }),
    visitor({ device: 'b2', name: null, lastSeen: hoursAgo(5), sessionsFinished: 0, sessionsStarted: 0, welcomed: false, opens: 1 }),
    visitor({ device: 'c3', name: 'Ava', email: 'ava@gmail.com', lastSeen: hoursAgo(30), sessionsFinished: 1, opens: 4 }),
  ];

  it('searches name, email and device', () => {
    expect(filterVisitors(list, 'chand', 'all', 'recent').map((v) => v.device)).toEqual(['a1']);
    expect(filterVisitors(list, 'gmail', 'all', 'recent').map((v) => v.device)).toEqual(['c3']);
    expect(filterVisitors(list, 'B2', 'all', 'recent').map((v) => v.device)).toEqual(['b2']);
  });

  it('filters by name and sign-in', () => {
    expect(filterVisitors(list, '', 'named', 'recent').map((v) => v.device)).toEqual(['a1', 'c3']);
    expect(filterVisitors(list, '', 'unnamed', 'recent').map((v) => v.device)).toEqual(['b2']);
    expect(filterVisitors(list, '', 'signedin', 'recent').map((v) => v.device)).toEqual(['c3']);
    expect(filterVisitors(list, '', 'anonymous', 'recent').map((v) => v.device)).toEqual(['a1', 'b2']);
  });

  it('sorts as asked, with unnamed devices last by name', () => {
    expect(filterVisitors(list, '', 'all', 'sessions').map((v) => v.device)).toEqual(['a1', 'c3', 'b2']);
    expect(filterVisitors(list, '', 'all', 'opens').map((v) => v.device)).toEqual(['a1', 'c3', 'b2']);
    expect(filterVisitors(list, '', 'all', 'name').map((v) => v.device)).toEqual(['c3', 'a1', 'b2']);
  });

  it('says in plain words how far each device got', () => {
    expect(visitorStatus(visitor({ sessionsFinished: 2 }), NOW).label).toBe('Studied');
    expect(visitorStatus(visitor({ sessionsFinished: 0, sessionsStarted: 1 }), NOW).label).toBe('Started a session, finished none');
    expect(visitorStatus(visitor({ welcomed: false, sessionsStarted: 0, sessionsFinished: 0 }), NOW).label).toBe('Opened, hasn’t started');
    expect(visitorStatus(visitor({ sessionsStarted: 0, sessionsFinished: 0, lastSeen: hoursAgo(24 * 10) }), NOW).label).toBe('Set up, then went quiet');
  });
});
