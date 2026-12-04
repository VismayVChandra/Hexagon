import type { AppData, StudySession } from '../types';
import { CELL_MS } from './hive';
import { hashString } from './id';
import { MIN, addDays, dayKey } from './time';

/**
 * Daily quests: three small goals a day, picked the same way for everyone on a given day, that pay spare honey for the shop.
 * Progress is worked out from today's saved sessions, so nothing about a quest is stored except that you collected its reward.
 * Only timed sessions count (like honey cells), so a hand-logged session can't complete a quest.
 */
export type QuestKind = 'cells' | 'long' | 'subjects' | 'morning' | 'exam' | 'focus' | 'car';

export interface QuestDef {
  id: string;
  kind: QuestKind;
  title: string;
  /** What "done" means: cells, minutes, subjects, or 1 for yes or no. */
  target: number;
  /** Spare honey for finishing it. */
  reward: number;
}

/** Every quest there can be. The first three are the "fill honey cells" size, chosen to fit the student's own daily goal. */
export const POOL: QuestDef[] = [
  { id: 'cells-3', kind: 'cells', title: 'Fill 3 honey cells', target: 3, reward: 5 },
  { id: 'cells-6', kind: 'cells', title: 'Fill 6 honey cells', target: 6, reward: 10 },
  { id: 'cells-12', kind: 'cells', title: 'Fill 12 honey cells', target: 12, reward: 15 },
  { id: 'long', kind: 'long', title: 'Study 25 minutes in one go', target: 25, reward: 10 },
  { id: 'subjects-2', kind: 'subjects', title: 'Study 2 different subjects', target: 2, reward: 10 },
  { id: 'morning', kind: 'morning', title: 'Start a session before noon', target: 1, reward: 5 },
  { id: 'exam', kind: 'exam', title: 'Study a subject with an exam coming up', target: 1, reward: 10 },
  { id: 'focus', kind: 'focus', title: 'Say how focused a session felt', target: 1, reward: 5 },
  { id: 'car-15', kind: 'car', title: 'Build a car for 15 minutes', target: 15, reward: 10 },
];

/** Finishing all three pays this on top. */
export const CHEST_REWARD = 15;
export const CHEST_ID = 'all';

export const questById = (id: string): QuestDef | undefined => POOL.find((q) => q.id === id);

/** Spare honey for each friend who joins through an invite (both people get it), and how many times it can be collected. */
export const REFERRAL_REWARD = 30;
export const REFERRAL_MAX = 5;

/**
 * A collected reward is remembered as "2026-12-02:cells-6" (or "2026-12-02:all" for the bonus) or, for an invite, "referral:" and the
 * friendship's id. Its worth is worked out from the key, so only the key needs saving.
 */
export const claimKey = (day: string, id: string) => `${day}:${id}`;
export const referralKey = (friendshipId: string) => `referral:${friendshipId}`;
export const isReferralKey = (k: string) => /^referral:[0-9a-f-]{36}$/.test(k);
/** Spare honey for moving up a division in the class league: once for each week it happens, remembered as "league:" and that week's Monday. */
export const LEAGUE_REWARD = 25;
export const leagueKey = (week: string) => `league:${week}`;
export const isLeagueKey = (k: string) => /^league:\d{4}-\d{2}-\d{2}$/.test(k);
export const isClaimKey = (k: string) => isReferralKey(k) || isLeagueKey(k) || (/^\d{4}-\d{2}-\d{2}:[a-z0-9-]+$/.test(k) && (k.endsWith(`:${CHEST_ID}`) || !!questById(k.slice(11))));
export const claimReward = (key: string): number => (isReferralKey(key) ? REFERRAL_REWARD : isLeagueKey(key) ? LEAGUE_REWARD : key.endsWith(`:${CHEST_ID}`) ? CHEST_REWARD : (questById(key.slice(11))?.reward ?? 0));

export interface QuestContext {
  /** All of the student's own sessions (sample data already left out). */
  sessions: StudySession[];
  subjectCount: number;
  /** Subjects with an exam in the next three weeks. */
  examSubjectIds: string[];
  dailyGoalMin: number;
}

/** The "fill cells" quest sized to the student: a short goal gets a short quest. */
const cellsFor = (goalMin: number) => (goalMin <= 45 ? 'cells-3' : goalMin <= 120 ? 'cells-6' : 'cells-12');

/** Today's three quests: one about honey cells, sized to the daily goal, and two more picked by the date from whatever suits this student. */
export function questsForDay(day: string, ctx: QuestContext): QuestDef[] {
  const first = questById(cellsFor(ctx.dailyGoalMin)) as QuestDef;
  const eligible = POOL.filter((q) => q.kind !== 'cells' && (q.kind !== 'subjects' || ctx.subjectCount >= 2) && (q.kind !== 'exam' || ctx.examSubjectIds.length > 0));
  const others = [...eligible].sort((a, b) => hashString(`${day}:${a.id}`) - hashString(`${day}:${b.id}`) || a.id.localeCompare(b.id)).slice(0, 2);
  return [first, ...others];
}

export interface QuestProgress {
  value: number;
  target: number;
  done: boolean;
}

export function questProgress(q: QuestDef, day: string, ctx: QuestContext): QuestProgress {
  const today = ctx.sessions.filter((s) => !s.demo && dayKey(s.startedAt) === day);
  const timed = today.filter((s) => !s.manual);
  const ms = (list: StudySession[]) => list.reduce((n, s) => n + s.studiedMs, 0);
  let value = 0;
  switch (q.kind) {
    case 'cells':
      value = Math.floor(ms(timed) / CELL_MS);
      break;
    case 'long':
      value = Math.floor(Math.max(0, ...timed.map((s) => s.studiedMs)) / MIN);
      break;
    case 'subjects':
      value = new Set(timed.filter((s) => s.studiedMs >= CELL_MS).map((s) => s.subjectId)).size;
      break;
    case 'morning':
      value = timed.some((s) => s.studiedMs >= CELL_MS && new Date(s.startedAt).getHours() < 12) ? 1 : 0;
      break;
    case 'exam':
      value = timed.some((s) => s.studiedMs >= 10 * MIN && ctx.examSubjectIds.includes(s.subjectId)) ? 1 : 0;
      break;
    case 'focus':
      value = today.some((s) => s.focus != null) ? 1 : 0;
      break;
    case 'car':
      value = Math.floor(ms(timed.filter((s) => s.scene === 'car')) / MIN);
      break;
  }
  const shown = Math.min(value, q.target);
  return { value: shown, target: q.target, done: value >= q.target };
}

export interface QuestRow {
  quest: QuestDef;
  progress: QuestProgress;
  claimed: boolean;
  /** Finished, and the reward hasn't been collected yet. */
  claimable: boolean;
}

export interface QuestBoard {
  rows: QuestRow[];
  /** All three are finished. */
  allDone: boolean;
  chestClaimed: boolean;
  chestClaimable: boolean;
  doneCount: number;
  /** Rewards ready to collect right now, bonus included. */
  claimableCount: number;
}

/** How many quests Home shows without being asked. The rest (and the all-quests bonus) are one tap away. */
export const SHOWN_QUESTS = 2;

/** The order to show quests in: ready to collect first, then still in progress, then finished and collected. Order within each group is kept. */
export function prioritizeQuests(rows: QuestRow[]): QuestRow[] {
  const rank = (r: QuestRow) => (r.claimable ? 0 : r.progress.done ? 2 : 1);
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
    .map((x) => x.r);
}

export function questBoard(day: string, ctx: QuestContext, claimed: string[]): QuestBoard {
  const have = new Set(claimed);
  const rows = questsForDay(day, ctx).map((quest) => {
    const progress = questProgress(quest, day, ctx);
    const isClaimed = have.has(claimKey(day, quest.id));
    return { quest, progress, claimed: isClaimed, claimable: progress.done && !isClaimed };
  });
  const allDone = rows.every((r) => r.progress.done);
  const chestClaimed = have.has(claimKey(day, CHEST_ID));
  const chestClaimable = allDone && !chestClaimed;
  return { rows, allDone, chestClaimed, chestClaimable, doneCount: rows.filter((r) => r.progress.done).length, claimableCount: rows.filter((r) => r.claimable).length + (chestClaimable ? 1 : 0) };
}

/** What the quests need to know, taken from the app's data. Sample data is left out. */
export function questContext(d: AppData, now: number): QuestContext {
  const today = dayKey(now);
  const horizon = addDays(today, 21);
  return {
    sessions: d.sessions.filter((s) => !s.demo),
    subjectCount: d.subjects.filter((s) => !s.demo).length,
    examSubjectIds: [...new Set(d.exams.filter((e) => !e.demo && e.date >= today && e.date <= horizon).map((e) => e.subjectId))],
    dailyGoalMin: d.settings.dailyGoalMin,
  };
}
