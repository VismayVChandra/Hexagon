import { useSyncExternalStore } from 'react';
import type { ActiveSession, AppData, EndReason, EntryPoint, Exam, FocusRating, Friend, PlanTask, RaceCars, RecoveryChoice, Scene, SessionSummary, Settings, SetupMemory, StudySession, Subject, TimerConfig } from '../types';
import { rememberSetup } from '../lib/setup';
import { LocalStorageAdapter, MemoryAdapter, STORAGE_KEY, StorageError, parseAppData, type StudyStorage } from '../storage/adapter';
import { emptyData, SUBJECT_COLORS } from '../data/seed';
import { makeSimFriend } from '../data/friendsSim';
import { uid } from '../lib/id';
import { computeView, continueFromLastSeen, countdownEndedAt, extendCountdown, isAway, pause, recoveryPlan, resume, skipBreak, stopAtLastSeen } from '../lib/timer';
import { dayKey as dayKeyOf, isValidDayKey } from '../lib/time';
import { currentStreak, longestStreak, todayMs, weekMs } from '../lib/stats';
import { streakState } from '../lib/streak';
import { buyFreeze, buyItem, collect, equip, itemById, spareHoney, type ShopItem, type Slot } from '../lib/shop';
import { CHEST_ID, LEAGUE_REWARD, REFERRAL_REWARD, claimKey, claimReward, leagueKey, questBoard, questContext, referralKey } from '../lib/quests';
import { GOLDEN_SESSION_MS, cellsFromMs, goldenDayKeys, rankFor, timedMs } from '../lib/hive';
import { applyBuild, buildMs, carById } from '../data/cars';
import { MIN } from '../lib/time';
import { DEBUT_MIN_RESULT_MS, debutClock, isUpset, raceResult } from '../lib/race';
import { showToast } from '../hooks/hooks';
import { analytics } from '../cloud/analytics';
import { trackCountdownDone, trackOpen, type SessionStatus, type TimerEventName } from '../cloud/timerEvents';

export interface StoreState {
  status: 'loading' | 'ready' | 'error';
  data: AppData;
  /** Set when load failed in a way the user must decide about. */
  loadError: { kind: 'corrupt' | 'unavailable'; message: string } | null;
  /** True when the last write failed (data may not survive a reload). */
  persistFailed: boolean;
  storageKind: 'local' | 'memory';
  /** Set when the app reopened with a session still running after a long gap. */
  away: { lastSeenAt: number } | null;
  /** Shown once on Home right after a session is saved. */
  summary: SessionSummary | null;
}

let storage: StudyStorage = new LocalStorageAdapter();
let state: StoreState = {
  status: 'loading',
  data: emptyData(),
  loadError: null,
  persistFailed: false,
  storageKind: 'local',
  away: null,
  summary: null,
};
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}
function set(patch: Partial<StoreState>) {
  state = { ...state, ...patch };
  emit();
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export const getState = () => state;
export function useStore(): StoreState {
  return useSyncExternalStore(subscribe, getState, getState);
}

function persist(data: AppData) {
  storage.save(data).then(
    () => {
      if (state.persistFailed) set({ persistFailed: false });
    },
    () => {
      if (!state.persistFailed) set({ persistFailed: true });
    },
  );
}

function commit(next: AppData) {
  state = { ...state, data: next };
  persist(next);
  emit();
}

function mutate(fn: (d: AppData) => AppData) {
  commit(fn(state.data));
}

// ---------- demo mode ----------

/** True while the app still holds sample sessions or exams that came with the first launch. */
export function isDemoMode(d: AppData): boolean {
  return d.sessions.some((s) => s.demo) || d.exams.some((e) => e.demo);
}

/**
 * Removes the sample content. Anything the student created is kept, and so is any sample subject
 * their own data still uses. Simulated friends are cleared unless listed in `keepFriendIds`.
 */
export function stripDemo(d: AppData, keepFriendIds: string[] = []): AppData {
  const sessions = d.sessions.filter((s) => !s.demo);
  const exams = d.exams.filter((e) => !e.demo);
  const used = new Set<string>([...sessions.map((s) => s.subjectId), ...exams.map((e) => e.subjectId)]);
  if (d.active) used.add(d.active.subjectId);
  // A sample subject the student's own data still uses becomes theirs.
  const subjects = d.subjects.filter((s) => !s.demo || used.has(s.id)).map((s) => (s.demo ? { ...s, demo: undefined } : s));
  const friends = d.friends.filter((f) => keepFriendIds.includes(f.id));
  return { ...d, sessions, exams, subjects, friends };
}

/**
 * Used by actions that mean "I'm really using this now" (start a session, add a subject, an exam or a
 * past session). While in demo mode, the first of these clears the sample data so the student lands in a fresh space.
 */
function mutateLeavingDemo(fn: (d: AppData) => AppData, keepFriendIds: string[] = []) {
  const wasDemo = isDemoMode(state.data);
  const next = fn(state.data);
  commit(wasDemo ? stripDemo(next, keepFriendIds) : next);
  if (wasDemo) showToast('Sample data cleared. This is your own fresh space now.', 'info');
}

// ---------- boot ----------

function detectAway(data: AppData, now: number): StoreState['away'] {
  const a = data.active;
  // A paused session left alone for a long time counts too: it would otherwise sit there unsaved forever.
  if (a && isAway(a, now)) return { lastSeenAt: a.lastSeenAt };
  return null;
}

export async function initStore(): Promise<void> {
  if (!LocalStorageAdapter.isAvailable()) {
    storage = new MemoryAdapter();
  } else if (!(storage instanceof LocalStorageAdapter)) {
    storage = new LocalStorageAdapter();
  }
  set({ status: 'loading', storageKind: storage.kind, loadError: null });
  try {
    let data = await storage.load();
    if (data == null) {
      // A brand-new visitor gets a clean app, not sample data: everything is there to look at, and the welcome comes when they first use something.
      data = emptyData();
      await storage.save(data).catch(() => set({ persistFailed: true }));
    } else if (isDemoMode(data) || data.friends.length > 0) {
      // Earlier versions started everyone on sample sessions and simulated friends. Clear them (anything the person made is kept).
      data = stripDemo(data);
      await storage.save(data).catch(() => set({ persistFailed: true }));
    }
    set({ status: 'ready', data, away: detectAway(data, Date.now()) });
    if (data.active && state.away) announceRecovery(data.active, Date.now());
  } catch (e) {
    const err = e instanceof StorageError ? e : new StorageError('unavailable', 'Something went wrong while opening your data.');
    set({ status: 'error', loadError: { kind: err.kind, message: err.message } });
  }
}

/** After a corrupt-data error: keep the unreadable copy aside and start with a fresh, empty app. */
export async function startFresh(): Promise<void> {
  storage.quarantine();
  const data = emptyData();
  await storage.save(data).catch(() => undefined);
  set({ status: 'ready', data, loadError: null, away: null });
}

/** Keep two open tabs in sync. */
export function watchOtherTabs() {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY || e.newValue == null) return;
    try {
      const data = parseAppData(JSON.parse(e.newValue));
      if (data) {
        state = { ...state, data };
        emit();
      }
    } catch {
      /* ignore */
    }
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

// ---------- subjects ----------

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function validateSubjectName(name: string, subjects: Subject[]): string | null {
  const t = name.trim();
  if (!t) return 'Give the subject a name.';
  if (t.length > 40) return 'Keep it to 40 characters or fewer.';
  if (subjects.some((s) => s.name.toLowerCase() === t.toLowerCase())) return 'You already have a subject with that name.';
  return null;
}

export function addSubject(name: string): Result<Subject> {
  const err = validateSubjectName(name, state.data.subjects);
  if (err) return { ok: false, error: err };
  const used = SUBJECT_COLORS.map((_, i) => state.data.subjects.filter((s) => s.color % SUBJECT_COLORS.length === i).length);
  const color = used.indexOf(Math.min(...used));
  const subject: Subject = { id: uid('sub'), name: name.trim(), color };
  mutateLeavingDemo((d) => ({ ...d, subjects: [...d.subjects, subject] }));
  return { ok: true, value: subject };
}

export function deleteSubject(id: string): Result<null> {
  const d = state.data;
  if (d.sessions.some((s) => s.subjectId === id) || d.exams.some((e) => e.subjectId === id) || d.active?.subjectId === id) {
    return { ok: false, error: 'This subject has sessions or exams, so it can’t be removed.' };
  }
  mutate((x) => ({ ...x, subjects: x.subjects.filter((s) => s.id !== id) }));
  return { ok: true, value: null };
}

// ---------- the trail of events about each session (see cloud/timerEvents.ts) ----------

/** Only when usage counts are on, and never in the way of studying. */
function trackTimer(name: TimerEventName, a: ActiveSession, extra: Parameters<typeof trackOpen>[2] = {}, now = Date.now()) {
  if (state.data.settings.analytics) trackOpen(name, a, extra, now);
}
function trackZero(a: ActiveSession, now: number) {
  if (state.data.settings.analytics) trackCountdownDone(a, now);
}

/** Hexagon is about to ask about a session that was left behind. Asked once per question: the same silence gives the same event. */
function announceRecovery(a: ActiveSession, now: number) {
  trackZero(a, now);
  trackTimer('study_session_recovery_shown', a, { once: String(a.lastSeenAt), awayMs: Math.max(0, now - a.lastSeenAt) }, now);
}

/** A "still alive" event about every five minutes while a session runs: enough to see how long it was kept open, not enough to flood. */
export const HEARTBEAT_EVENT_MS = 5 * MIN;
let beat = { id: '', at: 0 };
function noteHeartbeat(a: ActiveSession, now: number) {
  if (beat.id !== a.id) {
    beat = { id: a.id, at: now }; // the first one comes a full interval after the app first saw this session
    return;
  }
  if (now - beat.at < HEARTBEAT_EVENT_MS) return;
  beat.at = now;
  trackTimer('study_session_heartbeat', a, { lastHeartbeatAt: now }, now);
}

// ---------- active session ----------

/** For a car being built: it and the car built most recently before it, which it will race once it is finished. None if the garage is empty. */
function debutRaceCars(carId: string | undefined, garage: AppData['garage']): RaceCars | undefined {
  if (!carId) return undefined;
  const rival = [...garage].sort((a, b) => b.at - a.at).find((g) => g.carId !== carId && !!carById(g.carId));
  return rival ? [carId, rival.carId] : undefined;
}

export interface StartParams {
  scene?: Scene;
  carId?: string;
  /** The two garage cars to race, when scene is 'race'. */
  raceCars?: RaceCars;
  subjectId: string;
  topic: string;
  goal: string;
  config: TimerConfig;
  friendIds: string[];
  roomId?: string;
  /** What the student plans to get done (each line becomes a tick-off task). */
  tasks?: string[];
  /** Where the session is being started from, for knowing which doors students use. */
  entry?: EntryPoint;
}

/** Turns typed lines into tasks: trimmed, no blanks, no duplicates, at most 12. */
export function makeTasks(lines: string[] | undefined): PlanTask[] | undefined {
  const seen = new Set<string>();
  const out: PlanTask[] = [];
  for (const line of lines ?? []) {
    const text = line.trim().slice(0, 100);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push({ id: uid('tsk'), text, done: false });
    if (out.length >= 12) break;
  }
  return out.length ? out : undefined;
}

export function startSession(p: StartParams, now = Date.now()): Result<ActiveSession> {
  if (state.data.active) return { ok: false, error: 'A session is already in progress.' };
  if (!state.data.subjects.some((s) => s.id === p.subjectId)) return { ok: false, error: 'Choose a subject first.' };
  const active: ActiveSession = {
    id: uid('ses'),
    subjectId: p.subjectId,
    topic: p.topic.trim().slice(0, 80),
    goal: p.goal.trim().slice(0, 120),
    config: p.config,
    startedAt: now,
    runMs: 0,
    resumedAt: now,
    lastSeenAt: now,
    friendIds: p.friendIds,
    roomId: p.roomId,
    scene: p.scene ?? state.data.settings.scene,
    carId: p.scene === 'car' ? p.carId : undefined,
    raceCars: p.scene === 'race' ? p.raceCars : debutRaceCars(p.scene === 'car' ? p.carId : undefined, state.data.garage),
    tasks: makeTasks(p.tasks),
    entry: p.entry,
  };
  const setup: SetupMemory = {
    config: p.config,
    scene: active.scene ?? state.data.settings.scene,
    ...(active.scene === 'car' && active.carId ? { carId: active.carId } : {}),
    ...(active.scene === 'race' && active.raceCars ? { raceCars: active.raceCars } : {}),
  };
  mutateLeavingDemo(
    (d) => ({
      ...d,
      active,
      settings: {
        ...d.settings,
        lastSubjectId: p.subjectId,
        // a race isn't a default look: it needs two cars, so the scene setting stays as it was
        scene: active.scene === 'race' ? d.settings.scene : (active.scene ?? d.settings.scene),
        lastSetups: rememberSetup(d.settings.lastSetups, p.subjectId, setup, d.subjects.map((s) => s.id)),
      },
    }),
    p.friendIds,
  );
  analytics.track('session_start');
  trackTimer('study_session_started', active, { once: '1' }, now);
  return { ok: true, value: active };
}

function mutateActive(fn: (a: ActiveSession) => ActiveSession) {
  const a = state.data.active;
  if (!a) return;
  const next = fn(a);
  if (next !== a) mutate((d) => ({ ...d, active: next }));
}

/** Pause or resume. `silent` is for when the app does it on the student's behalf (the finish sheet), which is not a pause as far as the trail of events goes. */
export function pauseActive(now = Date.now(), opts: { silent?: boolean } = {}) {
  const before = state.data.active;
  if (!before || before.resumedAt == null) return;
  mutateActive((a) => pause(a, now));
  const a = state.data.active;
  if (a && !opts.silent) trackTimer('study_session_paused', a, {}, now);
}
export function resumeActive(now = Date.now(), opts: { silent?: boolean } = {}) {
  const before = state.data.active;
  if (!before || before.resumedAt != null) return;
  mutateActive((a) => resume(a, now));
  const a = state.data.active;
  if (a && !opts.silent) trackTimer('study_session_resumed', a, {}, now);
}
export const skipActiveBreak = (now = Date.now()) => mutateActive((a) => skipBreak(a, now));
export const extendActive = (min: number, now = Date.now()) => mutateActive((a) => extendCountdown(a, min, now));

/** Adds a task to the session in progress. Returns false when it is blank, a repeat, or the plan is full. */
export function addActiveTask(text: string): boolean {
  const a = state.data.active;
  if (!a) return false;
  const next = makeTasks([...(a.tasks ?? []).map((t) => t.text), text]);
  if (!next || next.length === (a.tasks?.length ?? 0)) return false;
  // keep the existing tasks (and their ticks), appending only the new one
  const added = next[next.length - 1];
  mutate((d) => (d.active ? { ...d, active: { ...d.active, tasks: [...(d.active.tasks ?? []), added] } } : d));
  return true;
}

export function toggleActiveTask(id: string) {
  mutate((d) => (d.active?.tasks ? { ...d, active: { ...d.active, tasks: d.active.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) } } : d));
}

export function removeActiveTask(id: string) {
  mutate((d) => {
    if (!d.active?.tasks) return d;
    const tasks = d.active.tasks.filter((t) => t.id !== id);
    return { ...d, active: { ...d.active, tasks: tasks.length ? tasks : undefined } };
  });
}

export function heartbeat(now = Date.now()) {
  const a = state.data.active;
  if (!a || a.resumedAt == null) return;
  // While the "still studying?" question is open, the time Hexagon can vouch for must not creep forward: a heartbeat would quietly turn the whole gap into seen time.
  if (state.away) return;
  // The same goes for a long silence: it is asked about first, never papered over by the next heartbeat.
  if (isAway(a, now)) {
    checkForAway(now);
    return;
  }
  mutate((d) => (d.active ? { ...d, active: { ...d.active, lastSeenAt: now } } : d));
  if (state.data.active) noteHeartbeat(state.data.active, now);
}

export type AwayChoice = 'save' | 'save_counting_away' | 'continue' | 'continue_counting_away' | 'discard';

/**
 * What to do with a session that was left behind. Time is only credited up to the last moment Hexagon saw the session open, unless the student
 * says they were studying, and then at most `COUNT_AWAY_MAX_MS` of it. Returns true when a session was saved, so the caller can show the reward.
 *  - save: stop where Hexagon last saw it open, and save that.
 *  - save_counting_away: save, counting the time since then too (only when that is on offer).
 *  - continue: carry on from now; the time nobody saw is not counted. A paused session just stays paused.
 *  - continue_counting_away: carry on, counting the time since then too (only when that is on offer).
 *  - discard: throw it away.
 * An old name for "continue" is still accepted ('keep').
 */
export function resolveAway(choice: AwayChoice | 'keep' | 'stop', now = Date.now()): boolean {
  const a = state.data.active;
  let saved = false;
  if (a) {
    const plan = recoveryPlan(a, now);
    const asked: AwayChoice = choice === 'keep' ? 'continue' : choice === 'stop' ? 'save' : choice;
    // A countdown that has run out can only be saved or discarded: carrying on would count time nobody can vouch for.
    const c: AwayChoice = plan.countdownDone && (asked === 'continue' || asked === 'continue_counting_away') ? 'save' : asked;
    const counting = (c === 'save_counting_away' || c === 'continue_counting_away') && plan.claimableMs != null;
    // What actually happens, after any fallback, is what gets recorded.
    const applied: AwayChoice = c === 'discard' ? 'discard' : c === 'save' || c === 'save_counting_away' ? (counting ? 'save_counting_away' : 'save') : plan.paused || !plan.canContinue ? 'continue' : counting ? 'continue_counting_away' : 'continue';
    trackTimer('study_session_recovery_selected', a, { once: String(a.lastSeenAt), recovered: true, recoveryChoice: applied, awayMs: Math.max(0, now - a.lastSeenAt) }, now);
    if (c === 'save' || c === 'save_counting_away') {
      if (counting) {
        saved = finishSession('', undefined, now, { reason: 'recovery_save', recovered: true, choice: 'save_counting_away' }).ok;
      } else {
        mutate((d) => ({ ...d, active: d.active ? stopAtLastSeen(d.active) : null }));
        saved = finishSession('', undefined, a.lastSeenAt, { reason: 'recovery_save', recovered: true, choice: 'save' }).ok;
      }
    } else if (c === 'discard') {
      mutate((d) => ({ ...d, active: null }));
      trackTimer('study_session_abandoned', a, { once: '1', endReason: 'discarded', status: 'abandoned', endedAt: now, recovered: true }, now);
    } else if (plan.paused) {
      mutate((d) => ({ ...d, active: d.active ? { ...d.active, lastSeenAt: now, recovery: { choice: 'continue', awayMs: 0, at: now } } : null }));
    } else if (plan.canContinue) {
      const choiceMade = counting ? 'continue_counting_away' : 'continue';
      const meta = { choice: choiceMade, awayMs: plan.awayMs, at: now } as const;
      mutate((d) => ({ ...d, active: d.active ? { ...(counting ? { ...d.active, lastSeenAt: now } : continueFromLastSeen(d.active, now)), recovery: meta } : null }));
    }
  }
  set({ away: null });
  return saved;
}

/** Call when the app comes back to the front: a running session that nobody has seen for a while is asked about, even if the page stayed open. */
export function checkForAway(now = Date.now()) {
  if (state.status !== 'ready' || state.away) return;
  const a = state.data.active;
  if (!a || a.resumedAt == null) return; // a paused clock is not running up time; app load still asks about those
  if (isAway(a, now)) {
    set({ away: { lastSeenAt: a.lastSeenAt } });
    announceRecovery(a, now);
  }
}

export interface FinishOptions {
  reason?: EndReason;
  recovered?: boolean;
  choice?: RecoveryChoice;
}

export function finishSession(notes: string, focus?: FocusRating, now = Date.now(), opts: FinishOptions = {}): Result<StudySession> {
  const a = state.data.active;
  if (!a) return { ok: false, error: 'There is no session to save.' };
  // A session is saved once. If this one is already in the history (a stale copy came back), just close it: nothing is credited a second time.
  const already = state.data.sessions.find((x) => x.id === a.id);
  if (already) {
    mutate((d) => ({ ...d, active: null }));
    trackTimer('study_session_saved', a, { duplicateBlocked: true, status: 'completed' }, now);
    return { ok: true, value: already };
  }
  const v = computeView(a, now);
  // A countdown that ran out ended when it hit zero, not when someone got round to saving it.
  const zeroAt = a.config.mode === 'countdown' && v.done ? countdownEndedAt(a) : null;
  const endedAt = zeroAt != null ? Math.max(a.startedAt, Math.min(now, zeroAt)) : now;
  const endReason: EndReason = opts.reason ?? (zeroAt != null ? 'countdown_complete' : 'manual_finish');
  const recoveryChoice: RecoveryChoice | undefined = opts.recovered ? opts.choice : a.recovery?.choice;
  // A race scene ends with a result: Grands Prix won by each car, and who was ahead.
  let raceOutcome: StudySession['race'];
  let raceSummary: SessionSummary['race'];
  const raceA = a.scene === 'race' && a.raceCars ? carById(a.raceCars[0]) : undefined;
  const raceB = a.scene === 'race' && a.raceCars ? carById(a.raceCars[1]) : undefined;
  if (a.raceCars && raceA && raceB) {
    const r = raceResult(a.id, raceA, raceB, v.totalRunMs);
    raceOutcome = { cars: a.raceCars, wins: r.wins };
    raceSummary = { cars: a.raceCars, wins: r.wins, winner: r.winner, photoFinish: r.photoFinish, upset: isUpset(raceA, raceB, r.winner) };
  }
  // A car finished in this session raced the one before it for the rest of the time.
  const debutNew = a.scene === 'car' ? carById(a.carId) : undefined;
  const debutRival = a.scene === 'car' && a.raceCars ? carById(a.raceCars[1]) : undefined;
  if (a.raceCars && debutNew && debutRival) {
    const clock = debutClock(v.studiedMs, state.data.builds[debutNew.id] ?? 0, buildMs(debutNew));
    if (clock != null && clock >= DEBUT_MIN_RESULT_MS) {
      const r = raceResult(`${a.id}:debut`, debutNew, debutRival, clock);
      raceOutcome = { cars: a.raceCars, wins: r.wins };
      raceSummary = { cars: a.raceCars, wins: r.wins, winner: r.winner, photoFinish: r.photoFinish, upset: isUpset(debutNew, debutRival, r.winner), debut: true };
    }
  }
  const session: StudySession = {
    id: a.id,
    subjectId: a.subjectId,
    topic: a.topic,
    goal: a.goal,
    notes: notes.trim().slice(0, 600),
    mode: a.config.mode,
    startedAt: a.startedAt,
    endedAt,
    studiedMs: v.studiedMs,
    breakMs: v.breakMs,
    friendIds: a.friendIds,
    roomId: a.roomId,
    scene: a.scene,
    carId: a.scene === 'car' ? a.carId : undefined,
    race: raceOutcome,
    tasks: a.tasks,
    focus,
    endReason,
    ...(recoveryChoice ? { recovered: true, recoveryChoice } : {}),
  };
  const before = state.data.sessions;
  const after = [...before, session];
  const dailyGoalMs = state.data.settings.dailyGoalMin * MIN;
  const bought = state.data.shop.freezeBuys;
  const prevStreak = currentStreak(before, now, bought);
  const streak = currentStreak(after, now, bought);
  const freezeEarned = streakState(after, now, bought).freezes > streakState(before, now, bought).freezes;
  const today = todayMs(after, now);

  // Rewards: honey cells, bee rank, today's golden cell, and car progress. Only timed sessions earn them.
  const cellsBefore = cellsFromMs(timedMs(before));
  const cellsAfter = cellsFromMs(timedMs(after));
  const rankBefore = rankFor(timedMs(before)).rank;
  const rankAfter = rankFor(timedMs(after)).rank;
  const goldenEarned = session.studiedMs >= GOLDEN_SESSION_MS && !goldenDayKeys(before).has(dayKeyOf(session.startedAt));
  const built = applyBuild(state.data.builds, state.data.garage, session.carId, session.studiedMs, now);
  const car = carById(session.carId);
  const carProgress = car ? (built.completed ? 1 : (built.builds[car.id] ?? 0) / buildMs(car)) : 0;

  const summary: SessionSummary = {
    sessionId: session.id,
    subjectId: session.subjectId,
    studiedMs: session.studiedMs,
    todayMs: today,
    dailyGoalMs,
    goalReached: todayMs(before, now) < dailyGoalMs && today >= dailyGoalMs,
    streakDays: streak.days,
    streakExtended: !prevStreak.todayDone && streak.todayDone,
    newBestStreak: streak.days >= 2 && streak.days > longestStreak(before, bought),
    freezeEarned: freezeEarned || undefined,
    weekMs: weekMs(after, now),
    weeklyGoalMs: state.data.settings.weeklyGoalMin * MIN,
    cellsAdded: cellsAfter - cellsBefore,
    hiveCells: cellsAfter,
    rankUp: rankAfter.id !== rankBefore.id ? { from: rankBefore.name, to: rankAfter.name } : undefined,
    goldenEarned,
    car: car ? { id: car.id, name: car.name, completed: !!built.completed, progress: carProgress } : undefined,
    race: raceSummary,
    tasks: a.tasks ? { done: a.tasks.filter((t) => t.done).length, total: a.tasks.length } : undefined,
  };
  mutate((d) => ({ ...d, sessions: after, active: null, builds: built.builds, garage: built.garage }));
  // Anonymous counts: only sessions of a minute or more count as "finished".
  if (session.studiedMs >= MIN) analytics.track('session_finish');
  if (built.completed) analytics.track('car_built');
  set({ summary });
  // The trail of events: a countdown that ran out, a finish by hand, and the save itself. Each happens once per session.
  const outcome = { startedAt: session.startedAt, endedAt, focusedMs: session.studiedMs, endReason, recovered: recoveryChoice ? true : undefined, recoveryChoice, status: (recoveryChoice ? 'recovered' : 'completed') as SessionStatus };
  if (zeroAt != null) trackZero(a, now);
  if (endReason === 'manual_finish') trackTimer('study_session_manual_finished', a, { once: '1', ...outcome }, now);
  trackTimer('study_session_saved', a, { once: '1', ...outcome }, now);
  return { ok: true, value: session };
}

/** Rate how focused a saved session felt (from the reward screen). Passing undefined clears the rating. */
export function setSessionFocus(sessionId: string, focus: FocusRating | undefined) {
  mutate((d) => ({ ...d, sessions: d.sessions.map((s) => (s.id === sessionId ? { ...s, focus } : s)) }));
}

export function dismissSummary() {
  if (state.summary) set({ summary: null });
}

export function discardSession() {
  const a = state.data.active;
  mutate((d) => ({ ...d, active: null }));
  if (a) trackTimer('study_session_abandoned', a, { once: '1', endReason: 'discarded', status: 'abandoned', endedAt: Date.now() });
}

/** A countdown has run out while the app was open: note it once, whether or not it is saved straight away. */
export function noteCountdownComplete(now = Date.now()) {
  const a = state.data.active;
  if (a) trackZero(a, now);
}

// ---------- history ----------

export interface ManualSessionInput {
  subjectId: string;
  /** YYYY-MM-DD */
  date: string;
  minutes: number;
  notes: string;
}

export function validateManualSession(i: ManualSessionInput, subjects: Subject[], now = Date.now()): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!subjects.some((s) => s.id === i.subjectId)) errs.subjectId = 'Choose a subject.';
  if (!isValidDayKey(i.date)) errs.date = 'Pick a valid date.';
  else if (new Date(i.date + 'T00:00:00').getTime() > now) errs.date = 'That date is in the future.';
  if (!Number.isFinite(i.minutes) || i.minutes < 1 || i.minutes > 720) errs.minutes = 'Enter between 1 and 720 minutes.';
  if (i.notes.length > 600) errs.notes = 'Keep notes under 600 characters.';
  return errs;
}

export function addManualSession(i: ManualSessionInput): Result<StudySession> {
  const errs = validateManualSession(i, state.data.subjects);
  if (Object.keys(errs).length) return { ok: false, error: Object.values(errs)[0] };
  const start = new Date(i.date + 'T12:00:00').getTime();
  const session: StudySession = {
    id: uid('ses'),
    subjectId: i.subjectId,
    topic: '',
    goal: '',
    notes: i.notes.trim(),
    mode: 'stopwatch',
    startedAt: start,
    endedAt: start + i.minutes * 60_000,
    studiedMs: Math.round(i.minutes) * 60_000,
    breakMs: 0,
    friendIds: [],
    manual: true,
  };
  mutateLeavingDemo((d) => ({ ...d, sessions: [...d.sessions, session] }));
  return { ok: true, value: session };
}

export function deleteSession(id: string) {
  mutate((d) => ({ ...d, sessions: d.sessions.filter((s) => s.id !== id) }));
}

// ---------- exams ----------

export interface ExamInput {
  subjectId: string;
  date: string;
  notes: string;
  targetHours: number;
}

export function validateExam(i: ExamInput, subjects: Subject[], isNew: boolean, todayKey: string): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!subjects.some((s) => s.id === i.subjectId)) errs.subjectId = 'Choose a subject.';
  if (!isValidDayKey(i.date)) errs.date = 'Pick a valid date.';
  else if (isNew && i.date < todayKey) errs.date = 'The exam date should be today or later.';
  if (!Number.isFinite(i.targetHours) || i.targetHours < 1 || i.targetHours > 200) errs.targetHours = 'Enter between 1 and 200 hours.';
  if (i.notes.length > 300) errs.notes = 'Keep notes under 300 characters.';
  return errs;
}

export function saveExam(i: ExamInput, existingId?: string): Result<Exam> {
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const errs = validateExam(i, state.data.subjects, !existingId, todayKey);
  if (Object.keys(errs).length) return { ok: false, error: Object.values(errs)[0] };
  if (existingId) {
    let updated: Exam | undefined;
    mutate((d) => ({
      ...d,
      exams: d.exams.map((e) => {
        if (e.id !== existingId) return e;
        updated = { ...e, subjectId: i.subjectId, date: i.date, notes: i.notes.trim(), targetHours: i.targetHours };
        return updated;
      }),
    }));
    return updated ? { ok: true, value: updated } : { ok: false, error: 'That exam no longer exists.' };
  }
  const exam: Exam = { id: uid('exm'), subjectId: i.subjectId, date: i.date, notes: i.notes.trim(), targetHours: i.targetHours, createdAt: Date.now() };
  mutateLeavingDemo((d) => ({ ...d, exams: [...d.exams, exam] }));
  return { ok: true, value: exam };
}

export function deleteExam(id: string) {
  mutate((d) => ({ ...d, exams: d.exams.filter((e) => e.id !== id) }));
}

// ---------- friends (simulated) ----------

export function validateFriendName(name: string, friends: Friend[]): string | null {
  const t = name.trim();
  if (!t) return 'Enter a name.';
  if (t.length > 30) return 'Keep it to 30 characters or fewer.';
  if (friends.some((f) => f.name.toLowerCase() === t.toLowerCase())) return 'You already have a friend with that name.';
  return null;
}

export function addFriend(name: string): Result<Friend> {
  const err = validateFriendName(name, state.data.friends);
  if (err) return { ok: false, error: err };
  const friend = makeSimFriend(uid('frd'), name.trim());
  mutate((d) => ({ ...d, friends: [...d.friends, friend] }));
  return { ok: true, value: friend };
}

export function removeFriend(id: string) {
  mutate((d) => ({ ...d, friends: d.friends.filter((f) => f.id !== id) }));
}

// ---------- settings & data ----------

export function updateSettings(patch: Partial<Settings>) {
  mutate((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
}

/**
 * Account sync hands over merged data. Applied to whatever the app holds right now (so nothing typed in the
 * meantime is lost), and quietly: no toast, no analytics.
 */
export function applySyncedData(fn: (d: AppData) => AppData) {
  const next = fn(state.data);
  if (next !== state.data) commit(next);
}

/**
 * A different account signed in on this device: its study data must not mix with the previous account's.
 * Clears sessions, subjects, exams and cars, and keeps this device's own preferences.
 */
export function clearStudyData() {
  const keep = state.data.settings;
  commit({ ...emptyData(), settings: { ...keep, displayName: '', lastSubjectId: undefined, lastSetups: {} } });
}

export function hasDemoData(d: AppData): boolean {
  return isDemoMode(d) || d.friends.length > 0;
}

/** Removes the sample sessions and exams plus all simulated friends. */
export function removeDemoData() {
  mutate((d) => stripDemo(d));
}

export async function resetEverything() {
  await storage.reset();
  const data = emptyData();
  await storage.save(data).catch(() => undefined);
  set({ data, away: null, persistFailed: false, summary: null });
}

export function exportJson(): string {
  return JSON.stringify(state.data, null, 2);
}

// ---------- the honey shop ----------

/** Buy something for Pip. Spare honey is your earned cells minus what you've bought; the hive itself is never touched. */
export function purchaseItem(id: string): Result<ShopItem> {
  const r = buyItem(state.data.shop, id, spareHoney(state.data.sessions, state.data.shop));
  if (!r.ok) return { ok: false, error: r.error };
  mutate((d) => ({ ...d, shop: r.shop }));
  return { ok: true, value: itemById(id) as ShopItem };
}

/** Buy a streak freeze. It joins your stock today (the stock holds two at most). */
export function purchaseFreeze(): Result<null> {
  const d = state.data;
  const now = Date.now();
  const stock = streakState(d.sessions, now, d.shop.freezeBuys).freezes;
  const r = buyFreeze(d.shop, dayKeyOf(now), spareHoney(d.sessions, d.shop), stock);
  if (!r.ok) return { ok: false, error: r.error };
  mutate((x) => ({ ...x, shop: r.shop }));
  return { ok: true, value: null };
}

/** Put something on Pip, or take it off (id = null). */
export function wear(slot: Slot, id: string | null) {
  mutate((d) => ({ ...d, shop: equip(d.shop, slot, id) }));
}

/** Collect a finished daily quest's honey (or the bonus for finishing all three). It can only be collected once, and only when it's really done. */
export function claimQuest(id: string): Result<number> {
  const d = state.data;
  const now = Date.now();
  const day = dayKeyOf(now);
  const board = questBoard(day, questContext(d, now), d.shop.claimed);
  const ready = id === CHEST_ID ? board.chestClaimable : !!board.rows.find((r) => r.quest.id === id)?.claimable;
  if (!ready) return { ok: false, error: 'That one isn’t ready to collect.' };
  const key = claimKey(day, id);
  mutate((x) => ({ ...x, shop: collect(x.shop, key) }));
  return { ok: true, value: claimReward(key) };
}

/** Collect the honey for a friend who joined through an invite. Once per friendship, and for the first five friends only. */
/** Collect the honey for moving up a division in the class league (once for each week). */
export function claimLeaguePromotion(week: string): Result<number> {
  const before = state.data.shop;
  const after = collect(before, leagueKey(week));
  if (after === before) return { ok: false, error: 'Already collected.' };
  mutate((d) => ({ ...d, shop: after }));
  return { ok: true, value: LEAGUE_REWARD };
}
export function claimReferral(friendshipId: string): Result<number> {
  const before = state.data.shop;
  const after = collect(before, referralKey(friendshipId));
  if (after === before) return { ok: false, error: 'Already collected, or you’ve reached the limit of five.' };
  mutate((d) => ({ ...d, shop: after }));
  return { ok: true, value: REFERRAL_REWARD };
}
