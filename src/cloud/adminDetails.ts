/** The detailed owner view, as returned by the server's admin_details() function (and a made-up one for development). */

import { LEAGUES, leagueFor } from '../lib/league';

export interface Person {
  id: string;
  /** The whole email address. Owner only. */
  email: string;
  createdAt: string;
  lastSignInAt: string | null;
  confirmed: boolean;
  /** The friends name they chose, or null if they never got that far. */
  name: string | null;
  friendCode: string | null;
  shareStatus: boolean;
  shareSubject: boolean;
  shareHive: boolean;
  friends: number;
  pending: number;
  /** Different phones or browsers seen with this account. */
  devices: number;
  lastActive: string | null;
  opens: number;
  sessionsStarted: number;
  sessionsFinished: number;
  carsBuiltEvents: number;
  activeDays: number;
  /** Total honey cells as published to friends, or null if never published. */
  cells: number | null;
  /** Honey cells this week as published, or null if not published yet. */
  weekCells: number | null;
  cars: number | null;
  showcaseAt: string | null;
  likesReceived: number;
  cheersReceived: number;
  /** Has a private synced copy of study data (its contents are never read here). */
  synced: boolean;
}

/** One device (a phone or browser) that has opened the app, signed in or not. */
export interface Visitor {
  /** The first 8 characters of its random id, enough to tell devices apart. */
  device: string;
  /** The first name typed in the welcome, if any. */
  name: string | null;
  /** The account's email if this device was ever signed in. */
  email: string | null;
  firstSeen: string;
  lastSeen: string;
  opens: number;
  sessionsStarted: number;
  sessionsFinished: number;
  carsBuilt: number;
  installed: boolean;
  welcomed: boolean;
  activeDays: number;
}

export interface ActivityItem {
  at: string;
  name: string;
  email: string | null;
  person: string | null;
  device: string;
}

export interface CarRow {
  id: string;
  owners: number;
  likes: number;
}

export interface AdminDetails {
  generatedAt: string;
  tz: string;
  thisWeek: string;
  eventsTotal: number;
  events24h: number;
  devicesTotal: number;
  eventsByName: Record<string, number>;
  people: Person[];
  activity: ActivityItem[];
  /** Sessions started by hour of day (24 values) and weekday (Monday first, 7 values), last 60 days. */
  byHour: number[];
  byWeekday: number[];
  retention: {
    day1Eligible: number;
    day1Back: number;
    weekEligible: number;
    weekBack: number;
    activeToday: number;
    active7d: number;
    active30d: number;
    users7d: number;
    users30d: number;
  };
  cars: CarRow[];
  /** Accounts by number of friends: keys "0" to "4" and "5+". */
  friendCounts: Record<string, number>;
  pendingRequests: number;
  visitors: Visitor[];
  /** How many devices have a name on record. */
  visitorsNamed: number;
  /** How many devices have study reminders switched on. */
  pushSubscribers: number;
}

const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown): number => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
};
const numOrNull = (v: unknown): number | null => (v == null ? null : num(v));
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const series = (v: unknown, length: number): number[] => Array.from({ length }, (_, i) => num(arr(v)[i]));

/** Turns whatever came back into a complete, well-typed object, so the page never shows NaN or crashes on a missing field. */
export function parseAdminDetails(raw: unknown): AdminDetails {
  const r = obj(raw);
  const ret = obj(r.retention);
  return {
    generatedAt: str(r.generated_at, new Date().toISOString()),
    tz: str(r.tz, 'UTC'),
    thisWeek: str(r.this_week),
    eventsTotal: num(r.events_total),
    events24h: num(r.events_24h),
    devicesTotal: num(r.devices_total),
    eventsByName: Object.fromEntries(Object.entries(obj(r.events_by_name)).map(([k, v]) => [k, num(v)])),
    people: arr(r.people).map((x) => {
      const p = obj(x);
      return {
        id: str(p.id),
        email: str(p.email, '(no email)'),
        createdAt: str(p.created_at),
        lastSignInAt: strOrNull(p.last_sign_in_at),
        confirmed: p.confirmed === true,
        name: strOrNull(p.name),
        friendCode: strOrNull(p.friend_code),
        shareStatus: p.share_status === true,
        shareSubject: p.share_subject === true,
        shareHive: p.share_hive === true,
        friends: num(p.friends),
        pending: num(p.pending),
        devices: num(p.devices),
        lastActive: strOrNull(p.last_active),
        opens: num(p.opens),
        sessionsStarted: num(p.sessions_started),
        sessionsFinished: num(p.sessions_finished),
        carsBuiltEvents: num(p.cars_built_events),
        activeDays: num(p.active_days),
        cells: numOrNull(p.cells),
        weekCells: numOrNull(p.week_cells),
        cars: numOrNull(p.cars),
        showcaseAt: strOrNull(p.showcase_at),
        likesReceived: num(p.likes_received),
        cheersReceived: num(p.cheers_received),
        synced: p.synced === true,
      } satisfies Person;
    }),
    activity: arr(r.activity).map((x) => {
      const a = obj(x);
      return { at: str(a.at), name: str(a.name), email: strOrNull(a.email), person: strOrNull(a.person), device: str(a.device) } satisfies ActivityItem;
    }),
    byHour: series(r.by_hour, 24),
    byWeekday: series(r.by_weekday, 7),
    retention: {
      day1Eligible: num(ret.day1_eligible),
      day1Back: num(ret.day1_back),
      weekEligible: num(ret.week_eligible),
      weekBack: num(ret.week_back),
      activeToday: num(ret.active_today),
      active7d: num(ret.active_7d),
      active30d: num(ret.active_30d),
      users7d: num(ret.users_7d),
      users30d: num(ret.users_30d),
    },
    cars: arr(r.cars).map((x) => {
      const c = obj(x);
      return { id: str(c.id), owners: num(c.owners), likes: num(c.likes) };
    }),
    friendCounts: Object.fromEntries(Object.entries(obj(r.friend_counts)).map(([k, v]) => [k, num(v)])),
    pendingRequests: num(r.pending_requests),
    visitors: arr(r.visitors).map((x) => {
      const v = obj(x);
      return {
        device: str(v.device),
        name: strOrNull(v.name),
        email: strOrNull(v.email),
        firstSeen: str(v.first_seen),
        lastSeen: str(v.last_seen),
        opens: num(v.opens),
        sessionsStarted: num(v.sessions_started),
        sessionsFinished: num(v.sessions_finished),
        carsBuilt: num(v.cars_built),
        installed: v.installed === true,
        welcomed: v.welcomed === true,
        activeDays: num(v.active_days),
      } satisfies Visitor;
    }),
    visitorsNamed: num(r.visitors_named),
    pushSubscribers: num(r.push_subscribers),
  };
}

/** What each event name means, in plain words. */
export const EVENT_LABEL: Record<string, string> = {
  app_open: 'Opened the app',
  session_start: 'Started a session',
  session_finish: 'Finished a session',
  car_built: 'Finished building a car',
  app_installed: 'Installed the app',
  welcome_done: 'Finished the welcome',
  welcome_shown: 'Opened the welcome',
  app_interact: 'Touched or scrolled the app',
  app_error: 'Hit a crash screen',
};

export const eventLabel = (name: string) => EVENT_LABEL[name] ?? name;

export type PersonSort = 'newest' | 'active' | 'honey' | 'friends' | 'email';

export const PERSON_SORTS: { id: PersonSort; label: string }[] = [
  { id: 'newest', label: 'Newest first' },
  { id: 'active', label: 'Last active' },
  { id: 'honey', label: 'Most honey' },
  { id: 'friends', label: 'Most friends' },
  { id: 'email', label: 'Email A to Z' },
];

const time = (iso: string | null) => (iso ? new Date(iso).getTime() || 0 : 0);

/** People matching the search (email, name or friend code), in the chosen order. */
export function filterPeople(people: Person[], query: string, sort: PersonSort): Person[] {
  const q = query.trim().toLowerCase();
  const list = q ? people.filter((p) => p.email.toLowerCase().includes(q) || (p.name ?? '').toLowerCase().includes(q) || (p.friendCode ?? '').includes(q.replace(/\s/g, ''))) : [...people];
  const by: Record<PersonSort, (a: Person, b: Person) => number> = {
    newest: (a, b) => time(b.createdAt) - time(a.createdAt),
    active: (a, b) => time(b.lastActive) - time(a.lastActive) || time(b.lastSignInAt) - time(a.lastSignInAt),
    honey: (a, b) => (b.cells ?? -1) - (a.cells ?? -1),
    friends: (a, b) => b.friends - a.friends,
    email: (a, b) => a.email.localeCompare(b.email),
  };
  return list.sort(by[sort]);
}

/** A plain-words status for one account, so the table can be read at a glance. */
export function personStatus(p: Person, now: number): { label: string; tone: 'good' | 'warn' | 'quiet' } {
  if (!p.confirmed) return { label: 'Email not confirmed', tone: 'warn' };
  if (!p.name) return { label: 'No friends name yet', tone: 'warn' };
  const last = Math.max(time(p.lastActive), time(p.lastSignInAt));
  if (last === 0) return { label: 'Never seen', tone: 'quiet' };
  const days = (now - last) / 86_400_000;
  if (days < 2) return { label: 'Active today', tone: 'good' };
  if (days < 7) return { label: 'Active this week', tone: 'good' };
  if (days < 30) return { label: 'Quiet for a while', tone: 'quiet' };
  return { label: 'Gone quiet', tone: 'quiet' };
}

/** How long ago, in a few words: "just now", "5 min ago", "3 h ago", "2 days ago". */
export function ago(iso: string | null, now: number): string {
  if (!iso) return 'never';
  const t = new Date(iso).getTime();
  if (!t) return 'never';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86_400);
  return d < 60 ? `${d} ${d === 1 ? 'day' : 'days'} ago` : `${Math.floor(d / 30)} months ago`;
}

/** How many people (who have published this week) are in each weekly league tier. */
export function leagueSpread(people: Person[]): { name: string; count: number }[] {
  const counts = new Map(LEAGUES.map((l) => [l.id, 0]));
  for (const p of people) if (p.weekCells != null) counts.set(leagueFor(p.weekCells).league.id, (counts.get(leagueFor(p.weekCells).league.id) ?? 0) + 1);
  return LEAGUES.map((l) => ({ name: l.name, count: counts.get(l.id) ?? 0 }));
}

const csvCell = (v: string | number | boolean | null) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Every account as a CSV, for a spreadsheet. */
export function peopleCsv(people: Person[]): string {
  const head = ['Email', 'Name', 'Friend code', 'Signed up', 'Last sign-in', 'Last active', 'Email confirmed', 'Friends', 'Devices', 'App opens', 'Sessions started', 'Sessions finished', 'Active days', 'Honey cells', 'Honey this week', 'Cars', 'Likes received', 'Shares status', 'Shares subject', 'Shares hive'];
  const rows = people.map((p) => [p.email, p.name, p.friendCode, p.createdAt, p.lastSignInAt, p.lastActive, p.confirmed, p.friends, p.devices, p.opens, p.sessionsStarted, p.sessionsFinished, p.activeDays, p.cells, p.weekCells, p.cars, p.likesReceived, p.shareStatus, p.shareSubject, p.shareHive]);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export type VisitorSort = 'recent' | 'newest' | 'sessions' | 'opens' | 'name';
export type VisitorFilter = 'all' | 'named' | 'unnamed' | 'signedin' | 'anonymous';

export const VISITOR_SORTS: { id: VisitorSort; label: string }[] = [
  { id: 'recent', label: 'Last seen' },
  { id: 'newest', label: 'Newest first' },
  { id: 'sessions', label: 'Most sessions' },
  { id: 'opens', label: 'Most opens' },
  { id: 'name', label: 'Name A to Z' },
];

export const VISITOR_FILTERS: { id: VisitorFilter; label: string }[] = [
  { id: 'all', label: 'Everyone' },
  { id: 'named', label: 'Gave a name' },
  { id: 'unnamed', label: 'No name' },
  { id: 'signedin', label: 'Signed in' },
  { id: 'anonymous', label: 'Not signed in' },
];

/** Devices matching the search (name, email or device id) and the filter, in the chosen order. */
export function filterVisitors(visitors: Visitor[], query: string, filter: VisitorFilter, sort: VisitorSort): Visitor[] {
  const q = query.trim().toLowerCase();
  const keep: Record<VisitorFilter, (v: Visitor) => boolean> = {
    all: () => true,
    named: (v) => !!v.name,
    unnamed: (v) => !v.name,
    signedin: (v) => !!v.email,
    anonymous: (v) => !v.email,
  };
  const list = visitors.filter((v) => keep[filter](v) && (!q || (v.name ?? '').toLowerCase().includes(q) || (v.email ?? '').toLowerCase().includes(q) || v.device.toLowerCase().includes(q)));
  const by: Record<VisitorSort, (a: Visitor, b: Visitor) => number> = {
    recent: (a, b) => time(b.lastSeen) - time(a.lastSeen),
    newest: (a, b) => time(b.firstSeen) - time(a.firstSeen),
    sessions: (a, b) => b.sessionsFinished - a.sessionsFinished || b.sessionsStarted - a.sessionsStarted,
    opens: (a, b) => b.opens - a.opens,
    name: (a, b) => (a.name ?? '\uffff').localeCompare(b.name ?? '\uffff'),
  };
  return list.sort(by[sort]);
}

/** A plain-words status for a device. */
export function visitorStatus(v: Visitor, now: number): { label: string; tone: 'good' | 'warn' | 'quiet' } {
  if (v.sessionsFinished > 0) return { label: 'Studied', tone: 'good' };
  if (v.sessionsStarted > 0) return { label: 'Started a session, finished none', tone: 'warn' };
  if (!v.welcomed) return { label: 'Opened, hasn’t started', tone: 'quiet' };
  const days = (now - time(v.lastSeen)) / 86_400_000;
  return { label: days < 3 ? 'Set up, yet to study' : 'Set up, then went quiet', tone: 'warn' };
}
