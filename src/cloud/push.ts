import { cloudConfigured } from './config';
import { removePushSubscription, savePushState } from './cloud';
import { notifyPermission } from '../lib/notify';
import { streakState } from '../lib/streak';
import { dayKey } from '../lib/time';
import type { StudySession } from '../types';

/**
 * Push reminders: a real notification on a closed phone. The browser hands Hexagon a private push address; we send that, the hour
 * the student asked for, their first name, their streak and the last day they studied to our server, and a scheduled job sends one
 * short reminder a day at that hour if they haven't studied yet. Nothing about what they study is sent.
 * It only runs when the app has a push key and a server (see docs/FRIENDS_SETUP.md), and only after notifications are allowed.
 */
export const VAPID_KEY: string = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? '';
export const pushConfigured = cloudConfigured && VAPID_KEY.length > 20;

export function pushSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof window !== 'undefined' && 'PushManager' in window;
}

/** The browser wants the public key as bytes. */
export function keyToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const bytesToB64 = (buf: ArrayBuffer | null): string => (buf ? btoa(String.fromCharCode(...new Uint8Array(buf))) : '');

export interface PushInputs {
  enabled: boolean;
  hour: number;
  name: string;
  sessions: StudySession[];
  /** Days streak freezes were bought in the shop. */
  freezeBuys?: string[];
}

export interface PushPayload {
  endpoint: string;
  p256dh: string;
  auth: string;
  tzOffsetMin: number;
  hour: number;
  name: string;
  streak: number;
  freezes: number;
  lastStudyDay: string;
}

/** What the server needs to know, from the saved sessions. Sample data and hand-logged sessions are left out of "last studied". */
export function pushState(i: PushInputs, now: number): Omit<PushPayload, 'endpoint' | 'p256dh' | 'auth'> {
  const real = i.sessions.filter((s) => !s.demo);
  const timed = real.filter((s) => !s.manual && s.studiedMs >= 60_000);
  const last = timed.reduce((k, s) => (dayKey(s.endedAt) > k ? dayKey(s.endedAt) : k), '');
  const st = streakState(real, now, i.freezeBuys ?? []);
  return { tzOffsetMin: new Date(now).getTimezoneOffset(), hour: Math.min(23, Math.max(0, Math.round(i.hour))), name: i.name.trim().slice(0, 30), streak: st.days, freezes: st.freezes, lastStudyDay: last };
}

let lastSent = '';

/**
 * Keep the push subscription in step with Settings. Returns true when push reminders are active for this device, so the older
 * on-device reminder (which only works on installed Android Chrome) can stand down and the student never gets two.
 */
export async function syncPush(i: PushInputs, now = Date.now()): Promise<boolean> {
  if (!pushConfigured || !pushSupported()) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return false; // dev builds have no service worker
    const existing = await reg.pushManager.getSubscription();
    const allowed = i.enabled && notifyPermission() === 'granted';
    if (!allowed) {
      if (existing) {
        await removePushSubscription(existing.endpoint).catch(() => undefined);
        await existing.unsubscribe().catch(() => undefined);
      }
      lastSent = '';
      return false;
    }
    const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID_KEY) }));
    const payload: PushPayload = { endpoint: sub.endpoint, p256dh: bytesToB64(sub.getKey('p256dh')), auth: bytesToB64(sub.getKey('auth')), ...pushState(i, now) };
    const key = JSON.stringify(payload);
    if (key === lastSent) return true;
    await savePushState(payload);
    lastSent = key;
    return true;
  } catch {
    return false; // reminders are a bonus; the on-device reminder still works
  }
}
