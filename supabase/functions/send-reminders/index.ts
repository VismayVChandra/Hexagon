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
import { localParts, planReminder, type Subscription } from './logic.ts';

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
