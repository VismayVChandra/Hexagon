import type { StudySession } from '../types';
import { CELL_MS } from './hive';
import { hashString } from './id';
import { CARS, type Car } from '../data/cars';
import { addDays, dayKey, daysBetween, weekStartKey } from './time';

/**
 * The weekly league. It counts honey cells, the same ones the hive already counts (a cell for every 5 focused minutes),
 * but only the ones filled this week, Monday to Sunday. Your tier comes from this week's honey and starts again each Monday.
 * Nothing new is stored: it is worked out from saved sessions. Only timed sessions count, and sample data never does.
 */

export interface League {
  id: string;
  name: string;
  /** Cells needed this week (12 cells is an hour of focus). */
  cells: number;
  blurb: string;
}

export const LEAGUES: League[] = [
  { id: 'seed', name: 'Seed', cells: 0, blurb: 'A new week. Fill your first cells.' },
  { id: 'bronze', name: 'Bronze', cells: 12, blurb: 'An hour in. The week is under way.' },
  { id: 'silver', name: 'Silver', cells: 36, blurb: 'Three hours of real focus.' },
  { id: 'gold', name: 'Gold', cells: 72, blurb: 'Six hours. A proper week.' },
  { id: 'platinum', name: 'Platinum', cells: 120, blurb: 'Ten hours. Few get here.' },
  { id: 'master', name: 'Hive master', cells: 180, blurb: 'Fifteen hours. The top of the league.' },
];

export interface LeagueStanding {
  league: League;
  next: League | null;
  /** 0 to 1 of the way from this league to the next (1 at the top). */
  progress: number;
  /** Cells still needed for the next league. */
  toNext: number;
}

export function leagueFor(cells: number): LeagueStanding {
  let idx = 0;
  for (let i = 0; i < LEAGUES.length; i++) if (cells >= LEAGUES[i].cells) idx = i;
  const league = LEAGUES[idx];
  const next = LEAGUES[idx + 1] ?? null;
  const progress = next ? (cells - league.cells) / (next.cells - league.cells) : 1;
  return { league, next, progress: Math.max(0, Math.min(1, progress)), toNext: next ? Math.max(0, next.cells - cells) : 0 };
}

/** How many cells the sessions filled in the week starting `weekStart` (timed sessions only; sample data is left out). */
export function weekCells(sessions: StudySession[], weekStart: string): number {
  let ms = 0;
  for (const s of sessions) {
    if (s.manual || s.demo) continue;
    if (weekStartKey(dayKey(s.startedAt)) === weekStart) ms += s.studiedMs;
  }
  return Math.floor(ms / CELL_MS);
}

export interface WeekRow {
  weekStart: string;
  cells: number;
  league: League;
  /** Whether this is the week in progress. */
  current: boolean;
}

/** The current week and the weeks before it, newest first. */
export function weekHistory(sessions: StudySession[], now: number, weeks = 8): WeekRow[] {
  const thisWeek = weekStartKey(dayKey(now));
  const rows: WeekRow[] = [];
  for (let i = 0; i < weeks; i++) {
    const weekStart = addDays(thisWeek, -7 * i);
    const cells = weekCells(sessions, weekStart);
    rows.push({ weekStart, cells, league: leagueFor(cells).league, current: i === 0 });
  }
  return rows;
}

/** Drops the empty weeks from before the first one with any honey, but always keeps this week and last week. */
export function trimHistory(rows: WeekRow[]): WeekRow[] {
  let last = rows.length - 1;
  while (last > 1 && rows[last].cells === 0) last--;
  return rows.slice(0, last + 1);
}

export type Movement = 'up' | 'same' | 'down';

/** How this week's league compares with last week's. */
export function movement(thisCells: number, lastCells: number): Movement {
  const a = LEAGUES.indexOf(leagueFor(thisCells).league);
  const b = LEAGUES.indexOf(leagueFor(lastCells).league);
  return a > b ? 'up' : a < b ? 'down' : 'same';
}

/** Whole days left in the week, counting today (7 on Monday, 1 on Sunday). */
export function daysLeftInWeek(now: number): number {
  const today = dayKey(now);
  return 7 - daysBetween(weekStartKey(today), today);
}

export interface BoardEntry {
  id: string;
  name: string;
  cells: number;
}

export interface BoardRow extends BoardEntry {
  /** 1 for the leader. People on the same cells share a place. */
  place: number;
  me: boolean;
  league: League;
}

/** The friends' table: you and the friends who share their hive, most honey first. */
export function board(me: { name: string; cells: number }, friends: BoardEntry[]): BoardRow[] {
  const all = [{ id: 'me', name: me.name, cells: me.cells, me: true }, ...friends.map((f) => ({ ...f, me: false }))];
  all.sort((a, b) => b.cells - a.cells || Number(b.me) - Number(a.me) || a.name.localeCompare(b.name));
  const rows: BoardRow[] = [];
  all.forEach((r, i) => rows.push({ ...r, place: i > 0 && rows[i - 1].cells === r.cells ? rows[i - 1].place : i + 1, league: leagueFor(r.cells).league }));
  return rows;
}

/** A steady made-up week for a simulated friend, so the table can be explored without an account. It grows through the week. */
export function demoWeekCells(friendId: string, now: number): number {
  const today = dayKey(now);
  const dayIndex = daysBetween(weekStartKey(today), today); // 0 on Monday
  const pace = 4 + (hashString(friendId) % 14); // cells per day, 4 to 17
  const wobble = hashString(`${friendId}:${weekStartKey(today)}`) % 7;
  return Math.max(0, Math.round(pace * (dayIndex + 0.6) + wobble - 3));
}

/**
 * The weekly Grand Final: your best car against that week's league champion. The champion is a car from the tier that matches your league
 * (Seed meets a Starter, Hive master meets a Hypercar), so the rival gets tougher as your week gets better. Which car it is depends only on
 * the week and the league, so it stays the same all week.
 */
export function finalRival(weekStart: string, leagueId: string): Car {
  const idx = Math.max(0, LEAGUES.findIndex((l) => l.id === leagueId));
  const tier = Math.min(6, idx + 1);
  const pool = CARS.filter((c) => c.tier === tier);
  const list = pool.length > 0 ? pool : CARS;
  return list[hashString(`${weekStart}:${tier}`) % list.length];
}

/** The car to enter by default: the highest tier you have built, and the newest among those. */
export function bestCar(owned: { car: Car; at: number }[]): Car | undefined {
  return [...owned].sort((a, b) => b.car.tier - a.car.tier || b.at - a.at)[0]?.car;
}
