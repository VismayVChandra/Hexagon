import type { ActiveSession, EndReason, EntryPoint, RecoveryChoice, StudySession, TimerMode } from '../types';
import { cloudConfigured } from './config';
import { analytics, isAnalyticsEnabled, onAnalyticsOptOut } from './analytics';
import { computeView, countdownEndedAt, sessionState } from '../lib/timer';
import { MIN } from '../lib/time';

/**
 * What happened to each study session, as a small trail of events: it started, paused, resumed, was seen alive now and then, a countdown ran
 * out, it was finished by hand, Hexagon asked about it after it was left behind, the student chose, it was saved or thrown away, and whether
 * its sync to the account worked. Every event carries the session's id, so one session's story can be put back together.
 *
 *  - Only ids, times, lengths and fixed words. Never a subject, topic or note. The server fills in who is signed in; the app never sends it.
 *  - Follows the "usage counts" switch in Settings, like the older anonymous counts. Switching it off empties the queue and the server forgets this device.
 *  - Never in the way of studying: everything here is wrapped so a failure is silent, and nothing waits for the network.
 *  - Works offline: events wait in a small queue on the phone and go when there is a connection, oldest first.
 *  - Safe to repeat: every event has an id. A thing that can happen only once per session (started, saved, ...) always gets the same id, so
 *    sending it twice, or noticing it twice, is one event. The server ignores an id it already has.
 * The older `session_start` / `session_finish` counts in analytics.ts are left exactly as they were.
 */

export const TIMER_EVENT_NAMES = [
  'study_session_started',
  'study_session_paused',
  'study_session_resumed',
  'study_session_heartbeat',
  'study_session_countdown_completed',
  'study_session_manual_finished',
  'study_session_recovery_shown',
  'study_session_recovery_selected',
  'study_session_saved',
  'study_session_abandoned',
  'study_session_sync_failed',
  'study_session_sync_succeeded',
] as const;
export type TimerEventName = (typeof TIMER_EVENT_NAMES)[number];

export type SessionStatus = 'running' | 'paused' | 'awaiting_completion' | 'completed' | 'recovered' | 'abandoned';
/** How a session ended, as events say it: the saved reasons, plus being thrown away. */
export type EventEndReason = EndReason | 'discarded';
export type EventRecoveryChoice = RecoveryChoice | 'discard';

export interface TimerEvent {
  /** The idempotency key. */
  id: string;
  name: TimerEventName;
  sessionId: string;
  /** When it happened on this phone (ms since 1970). */
  createdAt: number;
  startedAt?: number;
  endedAt?: number;
  timerMode?: TimerMode;
  /** The intended length, for a countdown (ms). */
  plannedMs?: number;
  /** The time credited as study (ms). */
  focusedMs?: number;
  endReason?: EventEndReason;
  recovered?: boolean;
  recoveryChoice?: EventRecoveryChoice;
  entryPoint?: EntryPoint;
  status?: SessionStatus;
  /** The last time Hexagon saw the session open. */
  lastHeartbeatAt?: number;
  /** How long nobody saw the session open (ms), when it was asked about. */
  awayMs?: number;
  /** A second attempt to save a session that was already saved. Counted on its own. */
  duplicateBlocked?: boolean;
}

export interface TimerEventInput extends Omit<TimerEvent, 'id' | 'createdAt'> {
  createdAt?: number;
  /** For something that can only happen once per session (or once per question asked): the same value always gives the same event id. */
  once?: string;
}

/** The shape the server takes. */
export function toWire(e: TimerEvent): Record<string, unknown> {
  return {
    event_id: e.id,
    name: e.name,
    session_id: e.sessionId,
    created_at: e.createdAt,
    started_at: e.startedAt,
    ended_at: e.endedAt,
    timer_mode: e.timerMode,
    planned_duration: e.plannedMs,
    actual_focused_duration: e.focusedMs,
    end_reason: e.endReason,
    recovery_flag: e.recovered,
    recovery_choice: e.recoveryChoice,
    entry_point: e.entryPoint,
    session_status: e.status,
    last_heartbeat_at: e.lastHeartbeatAt,
    away_ms: e.awayMs,
    duplicate_blocked: e.duplicateBlocked,
  };
}

function hash32(s: string, seed: number): number {
  let h = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** The same session, event and qualifier always give the same id, shaped like a UUID so the database accepts it. */
export function eventIdFor(sessionId: string, name: string, once: string): string {
  const key = `${sessionId}|${name}|${once}`;
  const hex = [0, 1, 2, 3].map((i) => hash32(key, i * 7919 + 13).toString(16).padStart(8, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export interface TimerSink {
  logTimerEvent(deviceId: string, e: TimerEvent): Promise<void>;
}

interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface TimerTrackerOptions {
  storage: KeyValue | null;
  uuid: () => string;
  isEnabled: () => boolean;
  deviceId: () => string;
  now?: () => number;
  /** How many events to keep while offline. */
  maxQueue?: number;
  /** How long to wait after a failed send before trying again. */
  retryMs?: number;
  /** How many times the server may refuse the same event (for a reason other than being offline) before it is dropped. */
  maxAttempts?: number;
  /** Is this failure just a missing connection? Those are kept for later. */
  isTransient?: (e: unknown) => boolean;
}

const QUEUE_KEY = 'hexagon.timerEvents';

interface Queued {
  e: TimerEvent;
  attempts: number;
}

export function createTimerTracker(opts: TimerTrackerOptions) {
  const now = opts.now ?? Date.now;
  const maxQueue = opts.maxQueue ?? 300;
  const retryMs = opts.retryMs ?? 60_000;
  const maxAttempts = opts.maxAttempts ?? 6;
  const isTransient = opts.isTransient ?? ((e: unknown) => (e as { kind?: string } | null)?.kind === 'network' || (typeof navigator !== 'undefined' && navigator.onLine === false));

  let sink: TimerSink | null = null;
  let queue: Queued[] = read();
  let flushing = false;
  let blockedUntil = 0;

  function read(): Queued[] {
    try {
      const raw = opts.storage?.getItem(QUEUE_KEY);
      const arr = raw ? (JSON.parse(raw) as unknown) : [];
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((x): x is Queued => !!x && typeof x === 'object' && !!(x as Queued).e && typeof (x as Queued).e.id === 'string' && typeof (x as Queued).e.sessionId === 'string' && typeof (x as Queued).e.createdAt === 'number' && (TIMER_EVENT_NAMES as readonly string[]).includes((x as Queued).e.name))
        .map((x) => ({ e: x.e, attempts: typeof x.attempts === 'number' ? x.attempts : 0 }))
        .slice(-maxQueue);
    } catch {
      return [];
    }
  }
  function write() {
    try {
      if (queue.length) opts.storage?.setItem(QUEUE_KEY, JSON.stringify(queue));
      else opts.storage?.removeItem(QUEUE_KEY);
    } catch {
      /* optional */
    }
  }
  /** When too many are waiting, heartbeats go first (they are the least precious), then the oldest of the rest. */
  function trim() {
    while (queue.length > maxQueue) {
      const beat = queue.findIndex((q) => q.e.name === 'study_session_heartbeat');
      queue.splice(beat >= 0 ? beat : 0, 1);
    }
  }

  async function flush(): Promise<void> {
    if (!sink || flushing || now() < blockedUntil) return;
    flushing = true;
    try {
      while (queue.length) {
        const head = queue[0];
        try {
          await sink.logTimerEvent(opts.deviceId(), head.e);
          queue = queue.filter((q) => q !== head);
          write();
        } catch (err) {
          if (!isTransient(err)) {
            head.attempts += 1;
            if (head.attempts >= maxAttempts) queue = queue.filter((q) => q !== head);
            write();
          }
          blockedUntil = now() + retryMs;
          return;
        }
      }
    } finally {
      flushing = false;
    }
  }

  return {
    /** Note that something happened to a session. Never throws, never waits. */
    track(input: TimerEventInput): void {
      try {
        if (!opts.isEnabled()) return;
        const { once, createdAt, ...rest } = input;
        const id = once != null ? eventIdFor(input.sessionId, input.name, once) : opts.uuid();
        if (queue.some((q) => q.e.id === id)) return; // already waiting to be sent
        queue.push({ e: { ...rest, id, createdAt: createdAt ?? now() }, attempts: 0 });
        trim();
        write();
        void flush();
      } catch {
        /* analytics must never get in the way of studying */
      }
    },
    /** Connect the server. Anything waiting is sent now. */
    attach(next: TimerSink | null): void {
      sink = next;
      blockedUntil = 0;
      void flush();
    },
    /** Usage counts were switched off: forget what is waiting. */
    clear(): void {
      queue = [];
      write();
    },
    flush,
    pending: () => queue.length,
    waiting: () => queue.map((q) => q.e),
  };
}

export type TimerTracker = ReturnType<typeof createTimerTracker>;

function safeStorage(): KeyValue | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : eventIdFor(String(Math.random()), String(Date.now()), String(Math.random())));

let current: TimerTracker = createTimerTracker({
  storage: safeStorage(),
  uuid: newId,
  isEnabled: () => cloudConfigured && isAnalyticsEnabled(),
  deviceId: () => analytics.deviceId(),
});
onAnalyticsOptOut(() => current.clear());

/** The tracker the app uses. (A thin wrapper so tests can swap in their own.) */
export const timerEvents = {
  track: (i: TimerEventInput) => current.track(i),
  attach: (s: TimerSink | null) => current.attach(s),
  clear: () => current.clear(),
  flush: () => current.flush(),
  pending: () => current.pending(),
};

/** For tests: use another tracker. */
export function useTrackerForTests(t: TimerTracker): void {
  current = t;
}

// ---------- building events from sessions ----------

/** The intended length for a countdown, or the focus block for Pomodoro. */
export const plannedMsOf = (a: Pick<ActiveSession, 'config'>): number | undefined =>
  a.config.mode === 'countdown' ? (a.config.targetMin ?? 25) * MIN : a.config.mode === 'pomodoro' && a.config.pomodoro ? a.config.pomodoro.focusMin * MIN : undefined;

/** What every event about an open session says about it. */
export function openFields(a: ActiveSession, now: number): Omit<TimerEventInput, 'name' | 'sessionId'> {
  return {
    startedAt: a.startedAt,
    timerMode: a.config.mode,
    plannedMs: plannedMsOf(a),
    focusedMs: computeView(a, now).studiedMs,
    entryPoint: a.entry,
    status: sessionState(a, now),
    lastHeartbeatAt: a.lastSeenAt,
    ...(a.recovery ? { recovered: true } : {}),
  };
}

/** Note something about an open session. */
export function trackOpen(name: TimerEventName, a: ActiveSession, extra: Partial<TimerEventInput> = {}, now = Date.now()): void {
  try {
    timerEvents.track({ name, sessionId: a.id, ...openFields(a, now), ...extra });
  } catch {
    /* never in the way of studying */
  }
}

/** When a countdown reached zero, as an event (the same event however many times it is noticed). */
export function trackCountdownDone(a: ActiveSession, now = Date.now()): void {
  const at = countdownEndedAt(a);
  if (at == null || a.config.mode !== 'countdown' || at > now) return;
  trackOpen('study_session_countdown_completed', a, { once: '1', createdAt: at, endedAt: at, status: 'awaiting_completion', focusedMs: plannedMsOf(a) }, now);
}

// ---------- sync of saved sessions to the account ----------

const SYNC_RECENT_MS = 3 * 24 * 60 * MIN;
const SYNC_FAILED_AGAIN_MS = 60 * MIN;
const MAX_PER_SYNC = 10;
const lastFailed = new Map<string, number>();

/**
 * Tell the trail that recently saved sessions reached the account (or did not). Only sessions the last sync didn't have yet, saved in the
 * last three days, newest ten. A failure for the same session is mentioned at most once an hour; a success once.
 */
export function reportSessionSync(kind: 'succeeded' | 'failed', sessions: StudySession[], alreadySynced: StudySession[], now = Date.now()): void {
  try {
    const known = new Set(alreadySynced.map((s) => s.id));
    const fresh = sessions
      .filter((s) => !s.manual && !s.demo && !known.has(s.id) && now - s.endedAt < SYNC_RECENT_MS)
      .sort((a, b) => b.endedAt - a.endedAt)
      .slice(0, MAX_PER_SYNC);
    for (const s of fresh) {
      if (kind === 'failed') {
        if (now - (lastFailed.get(s.id) ?? 0) < SYNC_FAILED_AGAIN_MS) continue;
        lastFailed.set(s.id, now);
      }
      timerEvents.track({
        name: kind === 'succeeded' ? 'study_session_sync_succeeded' : 'study_session_sync_failed',
        sessionId: s.id,
        ...(kind === 'succeeded' ? { once: 'ok' } : {}),
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        timerMode: s.mode,
        focusedMs: s.studiedMs,
        endReason: s.endReason,
        recovered: s.recovered === true ? true : undefined,
        recoveryChoice: s.recoveryChoice,
        status: s.recovered ? 'recovered' : 'completed',
      });
    }
  } catch {
    /* never in the way of studying */
  }
}
