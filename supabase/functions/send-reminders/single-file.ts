// Hexagon study reminders, part 2 of 2: a scheduled job that sends one short push notification a day to students who asked for it and
// haven't studied yet. The decisions (who, what, when) are in logic.ts; this file reads the table and sends.
//
// Deploy as a Supabase Edge Function named "send-reminders" with BOTH files (index.ts and logic.ts) and "Verify JWT" switched OFF (the
// schedule calls it with a secret instead). Then schedule it hourly. Steps are in docs/FRIENDS_SETUP.md ("Study reminders").
//
// Secrets it needs (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (like mailto:you@example.com), CRON_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase itself.

// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';

// ---- the decisions (the same code as logic.ts) ----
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

// ---- the sender ----
declare const Deno: any;

async function handle(req: Request): Promise<Response> {
  try {
    const secret = Deno.env.get('CRON_SECRET');
    if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Not allowed', { status: 401 });

    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com', Deno.env.get('VAPID_PUBLIC_KEY'), Deno.env.get('VAPID_PRIVATE_KEY'));
    const db = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

    const { data, error } = await db.from('push_subscriptions').select('*').limit(5000);
    if (error) return json({ error: 'Could not read push_subscriptions: ' + error.message }, 500);

    const now = Date.now();
    const due = (data as Subscription[]).map((s) => ({ s, r: planReminder(s, now) })).filter((x) => x.r);
    let sent = 0;
    let removed = 0;
    let failed = 0;

    for (let i = 0; i < due.length; i += 20) {
      await Promise.all(
        due.slice(i, i + 20).map(async ({ s, r }) => {
          try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(r), { TTL: 6 * 3600 });
            await db.from('push_subscriptions').update({ last_sent_day: localParts(now, s.tz_offset_min).day }).eq('endpoint', s.endpoint);
            sent++;
          } catch (e: any) {
            // 404 and 410 mean the phone no longer has this subscription: forget it.
            if (e?.statusCode === 404 || e?.statusCode === 410) {
              await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
              removed++;
            } else failed++;
          }
        }),
      );
    }
    return json({ checked: data.length, due: due.length, sent, removed, failed }, 200);
  } catch (e: any) {
    // Say what went wrong instead of a bare "500", so it can be read in the logs or the response.
    return json({ error: String(e?.message ?? e) }, 500);
  }
}

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(handle);
