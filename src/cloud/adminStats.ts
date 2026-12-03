/** The numbers on the owner dashboard, as returned by the server's admin_stats() function (and a fake one for development). */

export interface DailyPoint {
  /** yyyy-mm-dd in the owner's time zone. */
  day: string;
  visitors: number;
  newVisitors: number;
  started: number;
  finished: number;
  signups: number;
}

export interface RecentSignup {
  at: string;
  /** Already masked by the server, e.g. "vi***@gmail.com". */
  email: string;
  confirmed: boolean;
  named: boolean;
  friends: number;
}

export interface AdminStats {
  generatedAt: string;
  tz: string;
  /** When the first usage event was recorded. Visits before that were not counted. */
  trackingSince: string | null;
  /** Anonymous devices and what they did. One phone = one device, so this is people, roughly. */
  overview: {
    visitorsTotal: number;
    visitorsToday: number;
    visitors7d: number;
    visitors30d: number;
    returningVisitors: number;
    installed: number;
    startedStudying: number;
    finishedSession: number;
    sessionsStarted: number;
    sessionsFinished: number;
    /** Devices that finished the first-run welcome (counted from the version that added it). */
    welcomed: number;
    /** Devices that touched, scrolled or typed in the app (counted from the version that added it). */
    interacted: number;
    /** Devices that reached the welcome screens. */
    welcomeShown: number;
    /** Times someone hit the crash screen in the last 7 days (one per device per hour). */
    crashes7d: number;
    /** Crash screens ever recorded. */
    crashesTotal: number;
    /** Devices with a push-reminder subscription. */
    pushSubscribers: number;
    /** Devices first seen at least 1 day ago, and how many opened the app again exactly a day after their first visit. */
    d1Cohort: number;
    d1Retained: number;
    /** The same for 7 days. */
    d7Cohort: number;
    d7Retained: number;
    /** An estimate: minutes from the honey cells accounts publish for their hive (study time itself stays on phones). */
    studyMinutesEst: number;
    /** Accounts behind that estimate, and the days those accounts have existed. */
    studyAccounts: number;
    studyAccountDays: number;
    carsBuilt: number;
    signedInDevices: number;
    friendDevices: number;
  };
  /** Real accounts, straight from the database. */
  accounts: {
    total: number;
    confirmed: number;
    named: number;
    withFriends: number;
    friendships: number;
    sharingStatus: number;
    sharingSubject: number;
    /** Accounts whose friends may see their hive and cars. */
    sharingShowcase: number;
    /** Accounts whose app has actually sent a hive and cars. Fewer than sharing means some haven't updated yet. */
    showcasePublished: number;
    /** Accounts that joined the class league. */
    leagueMembers: number;
    /** League members who filled at least one honey cell this week. */
    leagueActive: number;
    carLikes: number;
    /** Different cars that at least one friend has liked. */
    carsLiked: number;
    /** Cheers on record: only the latest one per pair of friends is kept. */
    cheers: number;
    signups7d: number;
    recent: RecentSignup[];
  };
  daily: DailyPoint[];
}

const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown): number => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
};
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

/** Turns whatever came back into a complete, well-typed object, so the page never shows NaN or crashes on a missing field. */
export function parseAdminStats(raw: unknown): AdminStats {
  const r = obj(raw);
  const o = obj(r.overview);
  const a = obj(r.accounts);
  return {
    generatedAt: str(r.generated_at, new Date().toISOString()),
    tz: str(r.tz, 'UTC'),
    trackingSince: typeof r.tracking_since === 'string' ? r.tracking_since : null,
    overview: {
      visitorsTotal: num(o.visitors_total),
      visitorsToday: num(o.visitors_today),
      visitors7d: num(o.visitors_7d),
      visitors30d: num(o.visitors_30d),
      returningVisitors: num(o.returning_visitors),
      installed: num(o.installed),
      startedStudying: num(o.started_studying),
      finishedSession: num(o.finished_session),
      sessionsStarted: num(o.sessions_started),
      sessionsFinished: num(o.sessions_finished),
      welcomed: num(o.welcomed),
      interacted: num(o.interacted),
      welcomeShown: num(o.welcome_shown),
      crashes7d: num(o.crashes_7d),
      crashesTotal: num(o.crashes_total),
      pushSubscribers: num(o.push_subscribers),
      d1Cohort: num(o.d1_cohort),
      d1Retained: num(o.d1_retained),
      d7Cohort: num(o.d7_cohort),
      d7Retained: num(o.d7_retained),
      studyMinutesEst: num(o.study_minutes_est),
      studyAccounts: num(o.study_accounts),
      studyAccountDays: num(o.study_account_days),
      carsBuilt: num(o.cars_built),
      signedInDevices: num(o.signed_in_devices),
      friendDevices: num(o.friend_devices),
    },
    accounts: {
      total: num(a.total),
      confirmed: num(a.confirmed),
      named: num(a.named),
      withFriends: num(a.with_friends),
      friendships: num(a.friendships),
      sharingStatus: num(a.sharing_status),
      sharingSubject: num(a.sharing_subject),
      sharingShowcase: num(a.sharing_showcase),
      showcasePublished: num(a.showcase_published),
      leagueMembers: num(a.league_members),
      leagueActive: num(a.league_active),
      carLikes: num(a.car_likes),
      carsLiked: num(a.cars_liked),
      cheers: num(a.cheers),
      signups7d: num(a.signups_7d),
      recent: (Array.isArray(a.recent) ? a.recent : []).slice(0, 8).map((x) => {
        const e = obj(x);
        return { at: str(e.at), email: str(e.email, '—'), confirmed: e.confirmed === true, named: e.named === true, friends: num(e.friends) };
      }),
    },
    daily: (Array.isArray(r.daily) ? r.daily : []).slice(-60).map((x) => {
      const d = obj(x);
      return { day: str(d.day), visitors: num(d.visitors), newVisitors: num(d.new_visitors), started: num(d.started), finished: num(d.finished), signups: num(d.signups) };
    }),
  };
}

/** A percentage from 0 to 100, never above 100 and never NaN. */
export const pct = (part: number, whole: number): number => (whole > 0 ? Math.max(0, Math.min(100, Math.round((part / whole) * 100))) : 0);

export interface FunnelStep {
  id: string;
  label: string;
  hint: string;
  count: number;
  /** Share of everyone who opened the app, 0 to 100. */
  share: number;
}

/** From opening the app to making a friend. Counts are devices, and every step is shown against all visitors. */
export function visitorFunnel(o: AdminStats['overview']): FunnelStep[] {
  const steps: Omit<FunnelStep, 'share'>[] = [
    { id: 'open', label: 'Opened the app', hint: 'Devices that opened Hexagon at least once.', count: o.visitorsTotal },
    { id: 'interact', label: 'Touched or scrolled', hint: 'Used the app in some way after it opened, which a scanner or bot wouldn’t. Counted from the version that added this, so it can read low.', count: o.interacted },
    { id: 'shown', label: 'Opened the welcome', hint: 'Tapped something that needs the welcome (like Add my subjects), so the welcome came up.', count: o.welcomeShown },
    { id: 'welcome', label: 'Got through the welcome', hint: 'Finished or skipped the welcome screens. Only counts devices since this was added, so it can read low.', count: o.welcomed },
    { id: 'return', label: 'Came back on another day', hint: 'Opened it on two or more different days.', count: o.returningVisitors },
    { id: 'start', label: 'Started studying', hint: 'Began at least one session.', count: o.startedStudying },
    { id: 'finish', label: 'Finished a session', hint: 'Saved at least one session of a minute or more.', count: o.finishedSession },
    { id: 'login', label: 'Signed in', hint: 'Used an account for friends on this device.', count: o.signedInDevices },
    { id: 'friend', label: 'Made a friend', hint: 'Signed in and has at least one friend.', count: o.friendDevices },
  ];
  return steps.map((s) => ({ ...s, share: pct(s.count, o.visitorsTotal) }));
}

/** Total of one daily series, for the small "last 30 days" captions. */
export const sumDaily = (daily: DailyPoint[], key: 'visitors' | 'newVisitors' | 'started' | 'finished' | 'signups'): number => daily.reduce((n, d) => n + d[key], 0);

/** Short label for a yyyy-mm-dd day, e.g. "27 Nov". */
export function shortDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export interface ScoreRow {
  id: string;
  label: string;
  /** What to show. "—" when it can't be worked out here. */
  value: string;
  /** How it was worked out, or why it is missing. */
  note: string;
  /** True when it is a rough figure, not an exact count. */
  estimate?: boolean;
}

const fmt = (v: number) => v.toLocaleString('en-IN');
const rate = (part: number, whole: number) => (whole > 0 ? `${pct(part, whole)}%` : '—');

/** The fifteen numbers a founder asks for first, in one list, each with how it was worked out. */
export function scorecard(s: AdminStats): ScoreRow[] {
  const o = s.overview;
  const a = s.accounts;
  const perDay = o.studyAccountDays > 0 ? Math.round((o.studyMinutesEst / o.studyAccountDays) * 10) / 10 : null;
  return [
    { id: 'users', label: 'Total registered users', value: fmt(a.total), note: `${fmt(a.confirmed)} confirmed their email, ${fmt(a.named)} have a name and friend code.` },
    { id: 'visitors', label: 'Total unique visitors', value: fmt(o.visitorsTotal), note: 'Phones that opened the app at least once. One phone counts once, so it is people, roughly.' },
    { id: 'dau', label: 'DAU (today)', value: fmt(o.visitorsToday), note: 'Phones that opened the app today, in your time zone.' },
    { id: 'wau', label: 'WAU (last 7 days)', value: fmt(o.visitors7d), note: 'Phones that opened the app in the last 7 days.' },
    { id: 'mau', label: 'MAU (last 30 days)', value: fmt(o.visitors30d), note: 'Phones that opened the app in the last 30 days.' },
    { id: 'd1', label: 'Day 1 retention', value: rate(o.d1Retained, o.d1Cohort), note: o.d1Cohort > 0 ? `${fmt(o.d1Retained)} of ${fmt(o.d1Cohort)} phones opened the app again the day after their first visit.` : 'Not enough data yet.' },
    { id: 'd7', label: 'Day 7 retention', value: rate(o.d7Retained, o.d7Cohort), note: o.d7Cohort > 0 ? `${fmt(o.d7Retained)} of ${fmt(o.d7Cohort)} phones opened the app again exactly a week after their first visit.` : 'Not enough data yet.' },
    {
      id: 'avgmin',
      label: 'Average focused minutes per user per day',
      value: perDay == null ? '—' : `~${perDay} min`,
      note: perDay == null ? 'Study time stays on each phone, so this needs accounts that share their hive.' : `Estimate from ${fmt(o.studyAccounts)} accounts that share their hive: their honey cells (5 minutes each) over the days they have had an account.`,
      estimate: perDay != null,
    },
    {
      id: 'totalmin',
      label: 'Total study minutes',
      value: o.studyAccounts > 0 ? `~${fmt(o.studyMinutesEst)} min` : '—',
      note: o.studyAccounts > 0 ? `About ${fmt(Math.round(o.studyMinutesEst / 60))} hours. A lower bound: only accounts that share their hive are counted, because study time itself stays on phones.` : 'Study time stays on each phone, so this needs accounts that share their hive.',
      estimate: o.studyAccounts > 0,
    },
    { id: 'first5', label: 'First 5-minute completion rate', value: rate(o.finishedSession, o.startedStudying), note: `${fmt(o.finishedSession)} of ${fmt(o.startedStudying)} phones that started a session finished and saved one. A stand-in: the app doesn’t record a session’s length.`, estimate: true },
    { id: 'goal', label: 'Daily goal completion rate', value: '—', note: 'Not measured. Daily goals and study time stay on each phone, and the dashboard never reads them. Measuring it would mean sending one anonymous "goal reached" event a day.' },
    { id: 'league', label: 'League participants', value: fmt(a.leagueMembers), note: `${fmt(a.leagueActive)} filled at least one cell this week.` },
    { id: 'crashes', label: 'Total crashes', value: fmt(o.crashesTotal), note: `${fmt(o.crashes7d)} in the last 7 days. Counted since crash tracking began; one per phone per hour.` },
    { id: 'push', label: 'Push notification subscribers', value: fmt(o.pushSubscribers), note: 'Phones that turned on study reminders.' },
    { id: 'cost', label: 'Monthly infrastructure cost', value: '—', note: 'Not in the app. See Vercel (Usage) and Supabase (Billing) for what you are actually charged.' },
  ];
}
