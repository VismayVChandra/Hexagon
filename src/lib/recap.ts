import type { StudySession } from '../types';
import { CELL_MS } from './hive';
import { leagueFor } from './league';
import { DAY_PARTS, dayPartOf, type DayPart } from './stats';
import { MIN, addDays, dayKey, daysBetween, formatDuration, formatShortDate, weekStartKey } from './time';

/**
 * The weekly recap: one week, Monday to Sunday, boiled down to a few numbers a student is glad to see and happy to share.
 * It is worked out from the saved sessions, shows no subject names (so it is safe to post), and is the same on every device.
 */
export interface Recap {
  weekStart: string;
  weekEnd: string;
  /** The week isn't over yet. */
  inProgress: boolean;
  focusMs: number;
  sessions: number;
  /** Days with at least ten minutes of study, out of seven. */
  studyDays: number;
  /** Honey cells filled this week (timed sessions). */
  cells: number;
  leagueName: string;
  /** Study time for Monday to Sunday. */
  perDay: number[];
  bestDay: { day: string; ms: number } | null;
  bestPart: { id: DayPart; label: string; ms: number } | null;
  longestMs: number;
  prevFocusMs: number;
  /** Change on the week before, in per cent, or null when there was no week before to compare with. */
  changePct: number | null;
  /** The most study time in any week so far (and more than zero). */
  recordWeek: boolean;
  headline: string;
}

const STUDY_DAY_MIN = 10 * MIN;
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const weekdayOf = (dayKeyValue: string, weekStart: string) => WEEKDAYS[daysBetween(weekStart, dayKeyValue)] ?? '';

function weekTotals(sessions: StudySession[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of sessions) {
    const k = weekStartKey(dayKey(s.startedAt));
    m.set(k, (m.get(k) ?? 0) + s.studiedMs);
  }
  return m;
}

export function buildRecap(allSessions: StudySession[], weekStart: string, now: number): Recap {
  const sessions = allSessions.filter((s) => !s.demo);
  const weekEnd = addDays(weekStart, 6);
  const inWeek = sessions.filter((s) => {
    const k = dayKey(s.startedAt);
    return k >= weekStart && k <= weekEnd;
  });
  const perDay = Array.from({ length: 7 }, () => 0);
  for (const s of inWeek) perDay[daysBetween(weekStart, dayKey(s.startedAt))] += s.studiedMs;
  const focusMs = perDay.reduce((a, b) => a + b, 0);

  const timed = inWeek.filter((s) => !s.manual);
  const cells = Math.floor(timed.reduce((a, s) => a + s.studiedMs, 0) / CELL_MS);
  const partMs = new Map<DayPart, number>();
  for (const s of timed) partMs.set(dayPartOf(s.startedAt), (partMs.get(dayPartOf(s.startedAt)) ?? 0) + s.studiedMs);
  const topPart = [...partMs.entries()].sort((a, b) => b[1] - a[1])[0];
  const bestIdx = perDay.indexOf(Math.max(...perDay));

  const totals = weekTotals(sessions);
  const prevFocusMs = totals.get(addDays(weekStart, -7)) ?? 0;
  const earlier = [...totals.entries()].filter(([k]) => k < weekStart).map(([, v]) => v);
  const recordWeek = focusMs > 0 && earlier.length > 0 && focusMs > Math.max(...earlier);
  const inProgress = dayKey(now) <= weekEnd;
  // Comparing a week that is still going with a whole one would be unfair, so it waits until the week is over.
  const changePct = !inProgress && prevFocusMs > 0 ? Math.round(((focusMs - prevFocusMs) / prevFocusMs) * 100) : null;

  const headline =
    focusMs === 0
      ? inProgress
        ? 'A fresh week. Your first session starts the chart.'
        : 'A quiet week. Every week is a fresh start.'
      : recordWeek
        ? inProgress
          ? 'Already your best week yet'
          : 'Your best week yet'
        : changePct != null && changePct >= 10
          ? `Up ${changePct}% on the week before`
          : changePct != null && changePct <= -10
            ? 'A lighter week. Every week counts.'
            : inProgress
            ? 'A good start. Keep the days coming.'
            : 'A steady week. Consistency is the whole game.';

  return {
    weekStart,
    weekEnd,
    inProgress,
    focusMs,
    sessions: inWeek.length,
    studyDays: perDay.filter((ms) => ms >= STUDY_DAY_MIN).length,
    cells,
    leagueName: leagueFor(cells).league.name,
    perDay,
    bestDay: focusMs > 0 ? { day: addDays(weekStart, bestIdx), ms: perDay[bestIdx] } : null,
    bestPart: topPart ? { id: topPart[0], label: DAY_PARTS.find((p) => p.id === topPart[0])?.label ?? '', ms: topPart[1] } : null,
    longestMs: inWeek.reduce((m, s) => Math.max(m, s.studiedMs), 0),
    prevFocusMs,
    changePct,
    recordWeek,
    headline,
  };
}

/**
 * Which week the Home card should offer, if any: Sunday evening onwards for the week that is ending, then Monday and Tuesday for the
 * week that just ended. The recap page itself can show either week at any time.
 */
export function recapOffer(now: number): { weekStart: string; label: string } | null {
  const d = new Date(now);
  const today = dayKey(now);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  if (dow === 6 && d.getHours() >= 17) return { weekStart: weekStartKey(today), label: 'This week' };
  if (dow === 0 || dow === 1) return { weekStart: addDays(weekStartKey(today), -7), label: 'Last week' };
  return null;
}

/** The recap as plain lines, for the share text and the picture. */
export function recapSummary(r: Recap): { big: string; stats: { label: string; value: string }[]; range: string } {
  return {
    big: formatDuration(r.focusMs),
    range: `${formatShortDate(r.weekStart)} to ${formatShortDate(r.weekEnd)}`,
    stats: [
      { label: 'Honey cells', value: String(r.cells) },
      { label: 'Study days', value: `${r.studyDays} of 7` },
      { label: 'Best day', value: r.bestDay ? weekdayOf(r.bestDay.day, r.weekStart).slice(0, 3) : '—' },
      { label: 'League', value: r.leagueName },
    ],
  };
}
