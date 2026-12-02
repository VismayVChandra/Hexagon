import { daysBetween } from './time';

/**
 * Which car is the Car of the day. It depends only on the date and on which cars have a story, so everyone sees the same car on the
 * same day. The cars are taken in a shuffled order, one a day, and a car never comes round again until every other car has had its turn.
 * The first car of a new round is never the one that ended the round before, so the same car never shows two days running.
 */

const EPOCH = '2026-01-01';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh shuffle of the cars for one round (a round lasts as many days as there are cars). Pure and repeatable. */
export function shuffleFor(ids: string[], round: number): string[] {
  const sorted = [...ids].sort();
  const next = rng(hash(`cotd:${round}:${sorted.length}`));
  for (let i = sorted.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
  }
  return sorted;
}

/** The order the cars are actually shown in during a round, after making sure the round does not open with the car that closed the last one. */
export function playedOrder(ids: string[], round: number): string[] {
  let prevLast: string | undefined;
  let order: string[] = [];
  for (let r = 0; r <= Math.max(0, round); r++) {
    order = shuffleFor(ids, r);
    if (order.length > 1 && order[0] === prevLast) [order[0], order[1]] = [order[1], order[0]];
    prevLast = order[order.length - 1];
  }
  return order;
}

/** The id of the Car of the day for a YYYY-MM-DD day, picked from the cars that have a story. */
export function carIdOfDay(day: string, ids: string[]): string | undefined {
  const n = ids.length;
  if (n === 0) return undefined;
  const d = Math.max(0, daysBetween(EPOCH, day));
  const round = Math.floor(d / n);
  return playedOrder(ids, round)[d - round * n];
}
