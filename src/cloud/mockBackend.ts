/**
 * DEVELOPMENT ONLY. An in-memory stand-in for the Supabase backend so the friends UI can be tried without a
 * project: run `npm run dev` and open http://localhost:5173/?mockcloud=1. It is never included in production builds.
 *
 * Sign up with any email. The "confirmation link" is simulated: the account becomes confirmed 3 seconds after sign-up.
 * Use an email containing "+instant" (e.g. me+instant@example.com) to simulate a project with confirmation switched off.
 * Accounts live in localStorage, so signing out and back in keeps your code and friends, like the real thing.
 *
 * Friend codes to try:  482913 (Ava, studying)   715204 (Ben, online)   690138 (Chloe, finished)
 * Eight wrong codes in a session trigger the rate limit.
 * Sign up with an email containing "admin" (e.g. admin+instant@example.com) to see the owner dashboard, filled with made-up numbers
 * plus the events this browser records.
 */
import { parseAdminStats } from './adminStats';
import { parseAdminDetails } from './adminDetails';
import { CARS } from '../data/cars';
import { mulberry32 } from '../lib/id';
import { demoWeekCells } from '../lib/league';
import { CloudError, type AddFriendResult, type CloudBackend, type CloudProfile, type CloudUser, type DivisionResult, type FriendShowcase, type RemoteFriend } from './types';

const KEY = 'hexagon.mockcloud2';

interface Person {
  friendshipId: string;
  id: string;
  name: string;
  code: string;
  state: RemoteFriend['state'];
  subject: string | null;
  sessionMs: number;
  roomId: string | null;
  cells: number;
  cars: { id: string; at: number }[];
}
interface Account {
  id: string;
  email: string;
  password: string;
  confirmed: boolean;
  profile: CloudProfile | null;
  friendIds: string[];
  wrongGuesses: number;
  /** The synced study data (what Supabase keeps in public.user_data). */
  data?: { rev: number; doc: unknown };
  /** Cars I've liked, as "ownerId:carId". */
  liked?: string[];
  /** What I published about my own hive and cars. */
  showcase?: { cells: number; cars: { id: string; at: number }[]; week?: { start: string; cells: number } };
  /** Set once I have joined the class league. */
  league?: { division: number };
}
interface Db {
  accounts: Record<string, Account>;
  session: string | null;
}

/** Pretend classmates for the class league. */
const CLASSMATES = ['Riya', 'Arjun', 'Meera', 'Kabir', 'Isha', 'Dev', 'Anaya', 'Rohan', 'Tara', 'Vikram', 'Nisha', 'Aarav', 'Zoya', 'Kunal', 'Diya', 'Sameer', 'Pooja'];

const PEOPLE: Person[] = [
  { friendshipId: 'f-ava', id: 'u-ava', name: 'Ava', code: '482913', state: 'studying', subject: 'Organic chemistry', sessionMs: 41 * 60_000, roomId: 'quiet-library', cells: 412, cars: [{ id: 'bmw-x1', at: Date.now() - 2 * 86_400_000 }, { id: 'mahindra-thar', at: Date.now() - 6 * 86_400_000 }, { id: 'toyota-fortuner', at: Date.now() - 9 * 86_400_000 }, { id: 'maruti-swift', at: Date.now() - 14 * 86_400_000 }, { id: 'tata-nano', at: Date.now() - 20 * 86_400_000 }] },
  { friendshipId: 'f-ben', id: 'u-ben', name: 'Ben', code: '715204', state: 'online', subject: null, sessionMs: 0, roomId: null, cells: 96, cars: [{ id: 'tata-nano', at: Date.now() - 3 * 86_400_000 }] },
  { friendshipId: 'f-chloe', id: 'u-chloe', name: 'Chloe', code: '690138', state: 'finished', subject: 'Statistics', sessionMs: 55 * 60_000, roomId: null, cells: 1180, cars: [{ id: 'porsche-911', at: Date.now() - 86_400_000 }, { id: 'tesla-model-3', at: Date.now() - 5 * 86_400_000 }] },
];

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Db;
  } catch {
    /* fall through */
  }
  return { accounts: {}, session: null };
}
const EVENTS_KEY = 'hexagon.mockevents';
const localEvents = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(EVENTS_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

/** Made-up numbers in the shape the server returns, so the dashboard can be tried without a project. Real local events are added on top. */
function fakeStats(events: string[]): unknown {
  const rnd = mulberry32(7);
  const today = new Date();
  const daily = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today.getTime() - (29 - i) * 86_400_000);
    const visitors = Math.round(6 + i * 1.4 + rnd() * 7);
    const newV = Math.round(visitors * (0.75 - i * 0.012) + rnd() * 2);
    const started = Math.round(visitors * (0.5 + rnd() * 0.15));
    return {
      day: d.toISOString().slice(0, 10),
      visitors,
      new_visitors: Math.max(1, newV),
      started,
      finished: Math.round(started * (0.7 + rnd() * 0.25)),
      signups: Math.round(visitors * (0.08 + rnd() * 0.12)),
    };
  });
  const count = (name: string) => events.filter((e) => e === name).length;
  const visitorsTotal = daily.reduce((n, d) => n + d.new_visitors, 0) + count('app_open');
  const accountsTotal = daily.reduce((n, d) => n + d.signups, 0);
  return {
    generated_at: new Date().toISOString(),
    tz: 'UTC',
    tracking_since: daily[0].day + 'T09:00:00Z',
    overview: {
      visitors_total: visitorsTotal,
      visitors_today: daily[29].visitors + count('app_open'),
      visitors_7d: daily.slice(-7).reduce((n, d) => n + d.visitors, 0),
      visitors_30d: visitorsTotal,
      returning_visitors: Math.round(visitorsTotal * 0.42),
      installed: Math.round(visitorsTotal * 0.18),
      started_studying: Math.round(visitorsTotal * 0.61) + count('session_start'),
      finished_session: Math.round(visitorsTotal * 0.47) + count('session_finish'),
      sessions_started: Math.round(visitorsTotal * 2.4) + count('session_start'),
      sessions_finished: Math.round(visitorsTotal * 1.7) + count('session_finish'),
      welcomed: Math.round(visitorsTotal * 0.2) + count('welcome_done'),
      interacted: Math.round(visitorsTotal * 0.6),
      welcome_shown: Math.round(visitorsTotal * 0.3),
      crashes_7d: 2,
      cars_built: Math.round(visitorsTotal * 0.3) + count('car_built'),
      signed_in_devices: Math.round(accountsTotal * 1.1),
      friend_devices: Math.round(accountsTotal * 0.6),
    },
    accounts: {
      total: accountsTotal,
      confirmed: Math.round(accountsTotal * 0.93),
      named: Math.round(accountsTotal * 0.88),
      with_friends: Math.round(accountsTotal * 0.55),
      friendships: Math.round(accountsTotal * 0.9),
      sharing_status: Math.round(accountsTotal * 0.4),
      sharing_subject: Math.round(accountsTotal * 0.15),
      sharing_showcase: Math.round(accountsTotal * 0.85),
      showcase_published: Math.round(accountsTotal * 0.6),
      league_members: Math.round(accountsTotal * 0.4),
      league_active: Math.round(accountsTotal * 0.25),
      car_likes: Math.round(accountsTotal * 1.8),
      cars_liked: Math.round(accountsTotal * 0.9),
      cheers: Math.round(accountsTotal * 0.7),
      signups_7d: daily.slice(-7).reduce((n, d) => n + d.signups, 0),
      recent: [
        { at: new Date(today.getTime() - 3_600_000).toISOString(), email: 'sa***@gmail.com', confirmed: true, named: true, friends: 2 },
        { at: new Date(today.getTime() - 9_000_000).toISOString(), email: 'ri***@gmail.com', confirmed: true, named: true, friends: 0 },
        { at: new Date(today.getTime() - 40_000_000).toISOString(), email: 'an***@outlook.com', confirmed: false, named: false, friends: 0 },
        { at: new Date(today.getTime() - 90_000_000).toISOString(), email: 'me***@gmail.com', confirmed: true, named: true, friends: 5 },
      ],
    },
    daily,
  };
}

/** A made-up owner view for development: twenty-odd students with believable habits. */
function fakeDetails(): unknown {
  const rnd = mulberry32(11);
  const now = Date.now();
  const names = ['Ava', 'Ben', 'Chloe', 'Dev', 'Esha', 'Farhan', 'Gita', 'Hari', 'Isha', 'Jay', 'Kavya', 'Leo', 'Maya', 'Noor', 'Om', 'Priya', 'Qasim', 'Riya', 'Sam', 'Tara', 'Uma', 'Vik', 'Wren'];
  const domains = ['gmail.com', 'gmail.com', 'gmail.com', 'outlook.com', 'student.example.edu'];
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
  const people = names.map((n, i) => {
    const joinedDays = Math.floor(rnd() * 28) + 1;
    const keen = rnd();
    const confirmed = rnd() > 0.08;
    const named = confirmed && rnd() > 0.1;
    const opens = Math.round(keen * 40) + 1;
    const started = Math.round(keen * 22);
    const cells = named && rnd() > 0.15 ? Math.round(keen * keen * 900) : null;
    return {
      id: `u-${i}`,
      email: `${n.toLowerCase()}${rnd() > 0.5 ? '.' + Math.floor(rnd() * 99) : ''}@${domains[i % domains.length]}`,
      created_at: iso(joinedDays * 86_400_000 + rnd() * 3.6e6),
      last_sign_in_at: confirmed ? iso(rnd() * 5 * 86_400_000) : null,
      confirmed,
      name: named ? n : null,
      friend_code: named ? String(100000 + Math.floor(rnd() * 899999)) : null,
      share_status: rnd() > 0.55,
      share_subject: rnd() > 0.85,
      share_hive: rnd() > 0.1,
      friends: named ? Math.floor(rnd() * 7) : 0,
      pending: rnd() > 0.9 ? 1 : 0,
      devices: 1 + (rnd() > 0.8 ? 1 : 0),
      last_active: confirmed ? iso(rnd() * (keen > 0.5 ? 1.5 : 18) * 86_400_000) : null,
      opens,
      sessions_started: started,
      sessions_finished: Math.round(started * 0.8),
      cars_built_events: Math.floor(started / 5),
      active_days: Math.min(joinedDays, Math.round(keen * 12) + 1),
      cells,
      week_cells: cells == null ? null : Math.round(keen * 120 * rnd()),
      cars: cells == null ? null : Math.floor(cells / 150) + 1,
      showcase_at: cells == null ? null : iso(rnd() * 3 * 86_400_000),
      likes_received: Math.floor(rnd() * 6),
      cheers_received: Math.floor(rnd() * 4),
      synced: rnd() > 0.5,
    };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const kinds = ['app_open', 'session_start', 'session_finish', 'app_open', 'car_built', 'welcome_done', 'app_installed'];
  const activity = Array.from({ length: 40 }, (_, i) => {
    const p = people[Math.floor(rnd() * people.length)];
    const signedIn = rnd() > 0.35;
    return { at: iso(i * 11 * 60_000 + rnd() * 5 * 60_000), name: kinds[Math.floor(rnd() * kinds.length)], email: signedIn ? p.email : null, person: signedIn ? p.name : null, device: Math.floor(rnd() * 0xffffffff).toString(16).padStart(8, '0') };
  });
  const hours = [0, 0, 0, 0, 0, 1, 2, 4, 6, 8, 9, 7, 6, 8, 10, 11, 9, 8, 10, 13, 15, 12, 8, 3].map((v) => Math.round(v * (0.7 + rnd() * 0.6)));
  const monday = new Date(now);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const cars = CARS.slice(0, 14).map((c, i) => ({ id: c.id, owners: Math.max(1, 12 - i), likes: Math.floor(rnd() * 8) })).sort((a, b) => b.owners - a.owners);
  return {
    generated_at: new Date().toISOString(),
    tz: 'UTC',
    this_week: monday.toISOString().slice(0, 10),
    events_total: 2840,
    events_24h: 143,
    devices_total: 162,
    events_by_name: { app_open: 1650, session_start: 520, session_finish: 410, car_built: 96, app_installed: 58, welcome_done: 106 },
    people,
    activity,
    by_hour: hours,
    by_weekday: [84, 91, 78, 96, 70, 52, 49],
    retention: { day1_eligible: 150, day1_back: 63, week_eligible: 120, week_back: 52, active_today: 38, active_7d: 97, active_30d: 162, users_7d: 17, users_30d: 23 },
    cars,
    friend_counts: { '0': 8, '1': 4, '2': 5, '3': 3, '4': 2, '5+': 1 },
    pending_requests: 2,
    visitors_named: 14,
    push_subscribers: 9,
    visitors: Array.from({ length: 30 }, (_, i) => {
      const keen = rnd();
      const opens = Math.max(1, Math.round(keen * 25));
      const started = Math.round(keen * 10 * rnd());
      const p = people[i % people.length];
      const signedIn = i % 4 === 0;
      return {
        device: Math.floor(rnd() * 0xffffffff).toString(16).padStart(8, '0'),
        name: i % 3 === 2 ? null : names[(i * 7) % names.length],
        email: signedIn ? p.email : null,
        first_seen: iso((1 + Math.floor(rnd() * 20)) * 86_400_000),
        last_seen: iso(rnd() * 8 * 86_400_000),
        opens,
        sessions_started: started,
        sessions_finished: Math.round(started * 0.7),
        cars_built: Math.floor(started / 4),
        installed: rnd() > 0.7,
        welcomed: rnd() > 0.35,
        active_days: Math.min(opens, 1 + Math.floor(keen * 9)),
      };
    }),
  };
}

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

export function createMockBackend(): CloudBackend {
  const db = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  const me = (): Account => {
    const a = db.session ? db.accounts[db.session] : undefined;
    if (!a) throw new CloudError('You’ve been signed out. Please sign in again.', 'auth');
    return a;
  };
  const userOf = (a: Account): CloudUser => ({ id: a.id, email: a.email });

  return {
    async getUser() {
      const a = db.session ? db.accounts[db.session] : undefined;
      return a ? userOf(a) : null;
    },
    async signUp(email, password) {
      await wait();
      if (db.accounts[email]) throw new CloudError('That email already has an account. Try signing in instead.', 'validation');
      const instant = email.includes('+instant');
      db.accounts[email] = { id: `u-${Object.keys(db.accounts).length + 1}`, email, password, confirmed: instant, profile: null, friendIds: [], wrongGuesses: 0 };
      save();
      if (instant) {
        db.session = email;
        save();
        return { status: 'signed-in', user: userOf(db.accounts[email]) };
      }
      // Pretend the person taps the link in their email a few seconds later.
      setTimeout(() => {
        if (db.accounts[email]) {
          db.accounts[email].confirmed = true;
          save();
        }
      }, 3000);
      return { status: 'confirm-email' };
    },
    async signIn(email, password) {
      await wait();
      const a = db.accounts[email];
      if (!a || a.password !== password) throw new CloudError('Wrong email or password.', 'auth');
      if (!a.confirmed) throw new CloudError('Please confirm your email first. Tap the link we sent you, then sign in.', 'unconfirmed');
      db.session = email;
      save();
      return userOf(a);
    },
    async signInWithGoogle() {
      // Development stand-in: there is no Google here, so a made-up Google account is signed in on the spot.
      await wait();
      const email = 'google.student@example.com';
      db.accounts[email] ??= { id: 'u-google', email, password: '', confirmed: true, profile: null, friendIds: [], wrongGuesses: 0 };
      db.session = email;
      save();
      return userOf(db.accounts[email]);
    },
    async resendConfirmation() {
      await wait();
    },
    async sendPasswordReset() {
      await wait();
    },
    async setSession() {
      await wait();
      const email = 'link@example.com';
      db.accounts[email] ??= { id: 'u-link', email, password: 'password123', confirmed: true, profile: null, friendIds: [], wrongGuesses: 0 };
      db.session = email;
      save();
      return userOf(db.accounts[email]);
    },
    async updatePassword(newPassword) {
      me().password = newPassword;
      save();
    },
    async signOut() {
      db.session = null;
      save();
    },
    onSignedOut() {
      return () => undefined;
    },

    async getProfile() {
      const a = me();
      await wait(120);
      return a.profile;
    },
    async saveProfile(displayName) {
      const a = me();
      await wait();
      a.profile = a.profile ? { ...a.profile, displayName } : { id: a.id, displayName, friendCode: String(207364 + Object.keys(db.accounts).indexOf(a.email) * 1111), sharePresence: false, shareSubject: false, shareShowcase: true };
      save();
      return a.profile;
    },
    async regenerateCode() {
      const a = me();
      await wait();
      if (!a.profile) throw new CloudError('Create your profile first', 'validation');
      a.profile = { ...a.profile, friendCode: String(100000 + Math.floor(Math.random() * 900000)) };
      save();
      return a.profile.friendCode;
    },
    async setSharing(sharePresence, shareSubject) {
      const a = me();
      if (a.profile) a.profile = { ...a.profile, sharePresence, shareSubject: sharePresence && shareSubject };
      save();
    },

    async setShowcaseSharing(on) {
      const a = me();
      if (a.profile) a.profile = { ...a.profile, shareShowcase: on };
      if (!on) delete a.showcase;
      save();
    },
    async setShowcase(cells, cars, week) {
      const a = me();
      if (a.profile?.shareShowcase !== false) a.showcase = { cells, cars, week };
      save();
    },
    async getLeague() {
      const a = me();
      await wait(150);
      // The pretend friends have a steady, made-up week, so the table has something to show.
      return PEOPLE.filter((p) => a.friendIds.includes(p.id)).map((p) => ({ id: p.id, name: p.name, cells: demoWeekCells(p.id, Date.now()) }));
    },
    async joinLeague() {
      const a = me();
      await wait(150);
      if (!a.profile) throw new CloudError('Create your profile first', 'validation');
      a.league ??= { division: 0 };
      save();
    },
    async leaveLeague() {
      const a = me();
      await wait(150);
      delete a.league;
      save();
    },
    async leagueState(week) {
      const a = me();
      await wait(200);
      if (!a.league) return { joined: false, members: CLASSMATES.length };
      const mates = CLASSMATES.map((name) => ({ id: `c-${name}`, name, cells: demoWeekCells(`c-${name}`, Date.now()), me: false }));
      const group = [...mates, { id: a.id, name: a.profile?.displayName ?? 'You', cells: week.cells, me: true }].sort((x, y) => y.cells - x.cells);
      // A dev stand-in for last week's result, so the celebration card can be seen: localStorage hexagon.mock.leagueLast = 'up' | 'down' | 'stay'.
      let result: string | null = null;
      try {
        result = localStorage.getItem('hexagon.mock.leagueLast');
      } catch {
        /* optional */
      }
      const last: DivisionResult | null = result === 'up' || result === 'down' || result === 'stay' ? { week: week.start.replace(/\d\d$/, '01'), division: a.league.division, rank: result === 'up' ? 2 : result === 'down' ? 17 : 9, size: 18, result, cells: 31 } : null;
      return { joined: true, division: a.league.division, week: week.start, pending: false, group, last };
    },
    async getFriendShowcase(friendId): Promise<FriendShowcase> {
      const a = me();
      await wait(150);
      const p = PEOPLE.find((x) => x.id === friendId);
      if (!p || !a.friendIds.includes(p.id)) throw new CloudError('You are not friends with this person', 'validation');
      const liked = new Set(a.liked ?? []);
      return {
        name: p.name,
        shared: true,
        cells: p.cells,
        cars: p.cars.map((c, i) => ({ ...c, likes: ((i * 3 + p.cells) % 5) + (liked.has(`${p.id}:${c.id}`) ? 1 : 0), liked: liked.has(`${p.id}:${c.id}`) })),
      };
    },
    async getReferrals() {
      const a = me();
      await wait(120);
      // Development stand-in: the first pretend friend counts as an invite.
      const first = PEOPLE.find((p) => a.friendIds.includes(p.id));
      return first ? [{ friendshipId: '00000000-0000-4000-8000-0000000000a1', friendName: first.name, joinedAt: new Date().toISOString() }] : [];
    },
    async likeCar(ownerId, carId, like) {
      const a = me();
      await wait(120);
      const p = PEOPLE.find((x) => x.id === ownerId);
      const key = `${ownerId}:${carId}`;
      const set = new Set(a.liked ?? []);
      if (like) set.add(key);
      else set.delete(key);
      a.liked = [...set];
      save();
      const i = p ? p.cars.findIndex((c) => c.id === carId) : 0;
      return (((Math.max(i, 0) * 3 + (p?.cells ?? 0)) % 5) as number) + (like ? 1 : 0);
    },
    async myCarLikes() {
      const a = me();
      // Made-up likes from the pretend friends, so the numbers can be seen in development.
      return Object.fromEntries((a.showcase?.cars ?? []).map((c, i) => [c.id, (i + 1) % 4]).filter(([, n]) => (n as number) > 0));
    },
    async sendCheer() {
      me();
      await wait(150);
      return 'sent';
    },
    async getCheers() {
      me();
      return [];
    },

    async listFriends() {
      const a = me();
      await wait(150);
      const now = new Date().toISOString();
      return PEOPLE.filter((p) => a.friendIds.includes(p.id)).map((p) => ({
        friendshipId: p.friendshipId,
        id: p.id,
        name: p.name,
        state: p.state,
        subject: p.subject,
        sessionMs: p.sessionMs,
        roomId: p.roomId,
        updatedAt: now,
      }));
    },
    async addFriendByCode(code): Promise<AddFriendResult> {
      const a = me();
      await wait();
      const digits = code.replace(/\D/g, '');
      if (a.wrongGuesses >= 8) return { status: 'limited' };
      if (a.profile && digits === a.profile.friendCode) return { status: 'self' };
      const person = PEOPLE.find((p) => p.code === digits);
      if (!person) {
        a.wrongGuesses++;
        save();
        return { status: 'not_found' };
      }
      if (a.friendIds.includes(person.id)) return { status: 'already', name: person.name };
      a.friendIds.push(person.id);
      save();
      return { status: 'added', name: person.name };
    },
    async removeFriendship(id) {
      const a = me();
      await wait(150);
      const p = PEOPLE.find((x) => x.friendshipId === id);
      if (p) a.friendIds = a.friendIds.filter((x) => x !== p.id);
      save();
    },

    async setPresence() {
      me();
    },
    async clearPresence() {
      me();
    },
    async deleteMyData() {
      const a = me();
      a.profile = null;
      a.friendIds = [];
      save();
    },
    async deleteMyAccount() {
      const a = me();
      await wait(150);
      delete db.accounts[a.email];
      db.session = null;
      save();
    },

    async getUserData(sinceRev) {
      const a = me();
      await wait(80);
      if (!a.data) return { rev: 0, doc: null, unchanged: false };
      if (sinceRev != null && sinceRev === a.data.rev) return { rev: a.data.rev, doc: null, unchanged: true };
      return { rev: a.data.rev, doc: a.data.doc, unchanged: false };
    },
    async putUserData(doc, baseRev) {
      const a = me();
      await wait(120);
      const cur = a.data?.rev ?? 0;
      if (cur !== baseRev) return { status: 'conflict', rev: cur };
      a.data = { rev: cur + 1, doc };
      save();
      return { status: 'ok', rev: cur + 1 };
    },
    async deleteUserData() {
      const a = me();
      delete a.data;
      save();
    },

    async logTimerEvent(_deviceId, e) {
      void _deviceId;
      try {
        const list = JSON.parse(localStorage.getItem('hexagon.mock.timerEvents') ?? '[]') as { id: string }[];
        if (!list.some((x) => x.id === e.id)) localStorage.setItem('hexagon.mock.timerEvents', JSON.stringify([...list, e].slice(-500)));
      } catch {
        /* development stand-in only */
      }
    },
    async logEvent(_deviceId, name) {
      void _deviceId;
      localStorage.setItem(EVENTS_KEY, JSON.stringify([...localEvents(), name].slice(-500)));
    },
    async savePushState() {
      // Nothing to keep in the development stand-in.
    },
    async removePushSubscription() {
      // Nothing to keep in the development stand-in.
    },
    async setVisitorName() {
      // Nothing to keep in the development stand-in.
    },
    async forgetDevice() {
      localStorage.removeItem(EVENTS_KEY);
    },
    async isAdmin() {
      const a = db.session ? db.accounts[db.session] : undefined;
      return !!a && a.email.includes('admin');
    },
    async adminStats() {
      const a = db.session ? db.accounts[db.session] : undefined;
      if (!a || !a.email.includes('admin')) throw new CloudError('Only the app\u2019s owner can open the dashboard.', 'validation');
      await wait(300);
      return parseAdminStats(fakeStats(localEvents()));
    },
    async adminDetails() {
      const a = db.session ? db.accounts[db.session] : undefined;
      if (!a || !a.email.includes('admin')) throw new CloudError('Only the app\u2019s owner can open the dashboard.', 'validation');
      await wait(300);
      return parseAdminDetails(fakeDetails());
    },
  };
}
