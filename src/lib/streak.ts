import type { StudySession } from '../types';
import { CELL_MS } from './hive';
import { MIN, addDays, dayKey, daysBetween } from './time';

/**
 * Streaks, with freezes.
 *
 * A day counts toward the streak when at least 10 minutes were studied. One missed day used to end it, which is hard on a student with an
 * exam, a bad night or a trip. So focus earns protection: every 24 honey cells (two hours of timed focus) earns a streak freeze, up to two
 * in stock. When a day is missed and a freeze is in stock, the freeze covers it automatically and the streak carries on (a frozen day keeps
 * the streak alive but doesn't add to its count).
 *
 * Nothing is stored. The whole history is replayed from the saved sessions, so it stays correct across devices and after a sync.
 */
export const STREAK_MIN_MS = 10 * MIN;
export const FREEZE_EVERY_CELLS = 24;
export const MAX_FREEZES = 2;

export interface StreakState {
  /** Days in the current streak (studied days, frozen days not counted). */
  days: number;
  /** Today already has enough study to count. */
  todayDone: boolean;
  /** The longest streak there has ever been. */
  longest: number;
  /** Streak freezes in stock right now. */
  freezes: number;
  /** Honey cells still needed to earn the next freeze, or 0 when the stock is full. */
  cellsToNextFreeze: number;
  /** Days a freeze covered, oldest first. */
  frozenDays: string[];
  /** A freeze covered yesterday, so the streak is still alive thanks to it. */
  savedYesterday: boolean;
  /** Today hasn't counted yet and the streak is alive: this is the moment a reminder is for. */
  atRisk: boolean;
}

const sessionDayKey = (s: StudySession) => dayKey(s.startedAt);

/** `boughtFreezeDays`: the day each streak freeze was bought in the shop (one entry per freeze). They join the stock that day, like earned ones. */
export function streakState(sessions: StudySession[], now: number, boughtFreezeDays: string[] = []): StreakState {
  const bought = new Map<string, number>();
  for (const d of boughtFreezeDays) bought.set(d, (bought.get(d) ?? 0) + 1);
  const studied = new Map<string, number>();
  const timed = new Map<string, number>();
  for (const s of sessions) {
    const k = sessionDayKey(s);
    studied.set(k, (studied.get(k) ?? 0) + s.studiedMs);
    if (!s.manual && !s.demo) timed.set(k, (timed.get(k) ?? 0) + s.studiedMs);
  }
  const today = dayKey(now);
  const qualifies = (k: string) => (studied.get(k) ?? 0) >= STREAK_MIN_MS;
  const firstKey = [...studied.keys()].filter(qualifies).sort()[0];

  let run = 0;
  let longest = 0;
  let stock = 0;
  let timedMs = 0;
  let earned = 0;
  const frozenDays: string[] = [];

  if (firstKey && firstKey <= today) {
    const span = daysBetween(firstKey, today);
    for (let i = 0; i <= span; i++) {
      const k = addDays(firstKey, i);
      if (qualifies(k)) {
        run += 1;
        longest = Math.max(longest, run);
      } else if (k !== today && run > 0) {
        // A missed day (today isn't missed yet: there is still time).
        if (stock > 0) {
          stock -= 1;
          frozenDays.push(k);
        } else {
          run = 0;
        }
      }
      // Focus earns freezes, after the day's study, ready for the days that follow.
      timedMs += timed.get(k) ?? 0;
      const totalEarned = Math.floor(timedMs / CELL_MS / FREEZE_EVERY_CELLS);
      stock = Math.min(MAX_FREEZES, stock + (totalEarned - earned) + (bought.get(k) ?? 0));
      earned = totalEarned;
    }
  }

  const cells = Math.floor(timedMs / CELL_MS);
  const todayDone = qualifies(today);
  const yesterday = addDays(today, -1);
  return {
    days: run,
    todayDone,
    longest,
    freezes: stock,
    cellsToNextFreeze: stock >= MAX_FREEZES ? 0 : FREEZE_EVERY_CELLS - (cells % FREEZE_EVERY_CELLS),
    frozenDays,
    savedYesterday: frozenDays[frozenDays.length - 1] === yesterday && run > 0,
    atRisk: run > 0 && !todayDone,
  };
}
