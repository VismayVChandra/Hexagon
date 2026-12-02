// Hexagon study reminders, part 1 of 2: who gets which reminder, and when. Pure code with no imports, so the app's test suite can test it.
// Part 2 (index.ts, in the same Edge Function) reads the table and sends. Keep both files in the function named "send-reminders".

export interface Subscription {
  endpoint: string;
  p256dh: string;
  auth: string;
  tz_offset_min: number;
  remind_hour: number;
  name: string;
  streak: number;
  freezes: number;
  last_study_day: string;
  last_sent_day: string;
}

export interface Reminder {
  title: string;
  body: string;
  tag: string;
}

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

/** The student's own local day and hour, from the offset their phone reported (minutes behind UTC, as getTimezoneOffset gives it). */
export function localParts(nowMs: number, tzOffsetMin: number): { day: string; hour: number } {
  const d = new Date(nowMs - tzOffsetMin * 60_000);
  return { day: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, hour: d.getUTCHours() };
}

export function daysBetween(fromDay: string, toDay: string): number {
  const t = (k: string) => Date.parse(`${k}T00:00:00Z`);
  return Math.round((t(toDay) - t(fromDay)) / DAY);
}

/** How many hours after the chosen hour a late run may still send (the schedule can run a little late). */
export const LATE_WINDOW_HOURS = 2;
/** No reminders this long after the last study day: it stops nagging after two weeks. */
export const GIVE_UP_DAYS = 14;

/**
 * What to send this student right now, or null. At most one a day, only from their chosen hour (never late at night), never if they have
 * studied today or never studied, and it stops after two weeks away. The tone is warm: no guilt, no shaming.
 */
export function planReminder(sub: Subscription, nowMs: number): Reminder | null {
  const local = localParts(nowMs, sub.tz_offset_min);
  if (local.hour < sub.remind_hour || local.hour >= sub.remind_hour + LATE_WINDOW_HOURS || local.hour >= 22) return null;
  if (sub.last_sent_day === local.day) return null;
  if (!sub.last_study_day || sub.last_study_day === local.day) return null; // studied today, or hasn't started yet
  const gap = daysBetween(sub.last_study_day, local.day);
  if (gap < 1 || gap > GIVE_UP_DAYS) return null;
  const name = sub.name ? `, ${sub.name}` : '';

  if (gap === 1) {
    if (sub.streak >= 2) {
      return {
        title: `${sub.streak}-day streak`,
        body: sub.freezes > 0 ? `Your streak is waiting for today${name}. A freeze has your back, but a short block is better.` : `Your streak is waiting for today${name}. 25 minutes keeps it going.`,
        tag: 'hexagon-streak',
      };
    }
    return { title: 'A cell is waiting', body: `Ready for a focused block${name}? Five minutes fills a honey cell.`, tag: 'hexagon-reminder' };
  }
  if (gap <= 3) return { title: 'Your hive misses you', body: `One short block is enough to get going again${name}.`, tag: 'hexagon-reminder' };
  if (gap <= 7) return { title: 'Whenever you’re ready', body: `Your hive is right where you left it${name}. Ten minutes is a fine restart.`, tag: 'hexagon-reminder' };
  return { title: 'No pressure', body: `If today suits it${name}, one small block brings the hive back to life.`, tag: 'hexagon-reminder' };
}
