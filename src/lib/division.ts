import type { DivisionMember, DivisionResult } from '../cloud/types';

/**
 * The class league. People who join are put in groups of up to 20 in the same division. For a week (Monday to Sunday) everyone in a group
 * races on honey cells. When the week closes, the top quarter move up a division and the bottom quarter move down; the rest stay.
 * The server settles each week (supabase/schema.sql, `league_settle`) and these rules must match it.
 */

export interface Division {
  id: string;
  name: string;
  blurb: string;
}

export const DIVISIONS: Division[] = [
  { id: 'pollen', name: 'Pollen', blurb: 'Where everyone starts.' },
  { id: 'nectar', name: 'Nectar', blurb: 'The hive is warming up.' },
  { id: 'comb', name: 'Comb', blurb: 'Steady, serious hours.' },
  { id: 'jelly', name: 'Royal jelly', blurb: 'Only the keen get here.' },
  { id: 'queen', name: 'Queen', blurb: 'The top division.' },
];

/** The most people in one group. */
export const GROUP_SIZE = 20;
/** Cells you need to be moved up (half an hour of focus), so sitting at the top of a quiet group is not enough. */
export const MIN_CELLS_TO_MOVE_UP = 6;
/** The server settles a week this many hours after its Sunday ends (UTC), to let late phones sync. */
export const SETTLE_AFTER_HOURS = 6;

export const divisionAt = (i: number): Division => DIVISIONS[Math.max(0, Math.min(DIVISIONS.length - 1, Math.round(i)))];

/** How many people move up, and how many move down, in a group of `size`: a quarter each way, and none in a tiny group. */
export function moversFor(size: number): number {
  return size >= 3 ? Math.max(1, Math.floor(size / 4)) : 0;
}

export type Zone = 'up' | 'safe' | 'down';

/** Where a place falls: `index` is 0 for the leader. Matches the server's rule exactly. */
export function zoneFor(index: number, size: number, cells: number, division: number): Zone {
  const movers = moversFor(size);
  if (index < movers && cells >= MIN_CELLS_TO_MOVE_UP && division < DIVISIONS.length - 1) return 'up';
  if (index >= size - movers && division > 0) return 'down';
  return 'safe';
}

export interface DivisionRow extends DivisionMember {
  /** 1 for the leader. Everyone has their own place; the server breaks ties by who got there first. */
  place: number;
  zone: Zone;
}

/**
 * The group with my own count brought up to date from this device (the server only knows what was last sent).
 * People on the same cells keep the order the server gave, which is who reached it first.
 */
export function rankGroup(group: DivisionMember[], myCells: number, division: number): DivisionRow[] {
  const live = group.map((m, i) => ({ m: m.me ? { ...m, cells: Math.max(m.cells, myCells) } : m, i }));
  live.sort((a, b) => b.m.cells - a.m.cells || a.i - b.i);
  return live.map(({ m }, idx) => ({ ...m, place: idx + 1, zone: zoneFor(idx, live.length, m.cells, division) }));
}

/** How many more cells it takes to pass the person just above the promotion line, or 0 if already in it (or there is no line). */
export function cellsToPromotion(rows: DivisionRow[], division: number): number {
  const me = rows.findIndex((r) => r.me);
  if (me < 0) return 0;
  const movers = moversFor(rows.length);
  if (movers === 0 || division >= DIVISIONS.length - 1) return 0;
  const mine = rows[me].cells;
  const need = Math.max(MIN_CELLS_TO_MOVE_UP, rows[movers - 1].cells + 1);
  if (me < movers && mine >= MIN_CELLS_TO_MOVE_UP) return 0;
  return Math.max(0, need - mine);
}

/** The division you are in after a settled week. */
export function divisionAfter(division: number, result: DivisionResult['result']): number {
  const d = result === 'up' ? division + 1 : result === 'down' ? division - 1 : division;
  return Math.max(0, Math.min(DIVISIONS.length - 1, d));
}

/** The ordinal for a place: 1st, 2nd, 3rd, 4th … 11th, 12th, 13th, 21st. */
export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

/** What to tell someone about the week that just closed. */
export function resultMessage(r: DivisionResult): { title: string; body: string } {
  const was = divisionAt(r.division).name;
  const now = divisionAt(divisionAfter(r.division, r.result)).name;
  const place = `${ordinal(r.rank)} of ${r.size} in ${was}`;
  if (r.result === 'up') return { title: `You moved up to ${now}!`, body: `You finished ${place} with ${r.cells} ${r.cells === 1 ? 'cell' : 'cells'}. A new group, a harder race.` };
  if (r.result === 'down') return { title: `You dropped to ${now}`, body: `You finished ${place}. A calmer group this week, and a fresh chance to climb back.` };
  return { title: `You stayed in ${was}`, body: `You finished ${place} with ${r.cells} ${r.cells === 1 ? 'cell' : 'cells'}. A new week starts now.` };
}
