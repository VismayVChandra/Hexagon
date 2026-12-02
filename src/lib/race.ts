import { CARS, type BodyStyle, type Car } from '../data/cars';

/**
 * The race: two cars from your garage lap a track while you study. Everything here is pure maths (no drawing), so it is
 * deterministic: the same seed and the same study time always give the same race. The race clock is the session's running time,
 * so the cars only move while the timer runs, and a paused session is a paused race.
 *
 * A "Grand Prix" is LAPS laps. When one finishes the cars line up again and the next one starts, so a long session is a series
 * and the wins are counted. Better cars are a little faster, but luck matters (a form for the day, a surge or a slip now and then,
 * and the car behind gets a tow), so a humble hatchback can beat a supercar now and then.
 */

export const LAPS = 5;
/** Seconds one lap takes at an even pace. */
export const LAP_S = 30;
/** A short pause after a car wins, before the next Grand Prix. */
export const CELEBRATE_S = 7;
export const TRACK_LEN = 240;
export const TRACK_WIDTH = 12;
const DT = 0.25;
const SECTOR_S = 3;

// ---------- the track ----------

export interface TrackPoint {
  x: number;
  z: number;
  /** Unit direction of travel. */
  dx: number;
  dz: number;
}

const N = 720;
interface TrackTable {
  x: Float64Array;
  z: Float64Array;
  /** Cumulative length at each sample, last = total. */
  len: Float64Array;
}

function buildTrack(): TrackTable {
  // A closed loop with a long sweeping side, a tight bend and a kink: r(theta) stays positive, so it never crosses itself.
  const raw = (i: number) => {
    const t = (i / N) * Math.PI * 2;
    const r = 1 + 0.3 * Math.cos(2 * t) + 0.11 * Math.cos(3 * t + 0.8);
    return [r * Math.cos(t) * 1.08, r * Math.sin(t) * 0.7] as const;
  };
  const rx = new Float64Array(N + 1);
  const rz = new Float64Array(N + 1);
  const len = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const [x, z] = raw(i % N);
    rx[i] = x;
    rz[i] = z;
    if (i > 0) len[i] = len[i - 1] + Math.hypot(x - rx[i - 1], z - rz[i - 1]);
  }
  const k = TRACK_LEN / len[N];
  for (let i = 0; i <= N; i++) {
    rx[i] *= k;
    rz[i] *= k;
    len[i] *= k;
  }
  return { x: rx, z: rz, len };
}

const TRACK = buildTrack();

/** Where the centre line is, and which way it points, at a lap fraction (any real number; the fractional part is used). */
export function trackAt(lap: number): TrackPoint {
  const f = lap - Math.floor(lap);
  const d = f * TRACK_LEN;
  let lo = 0;
  let hi = N;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (TRACK.len[mid] <= d) lo = mid;
    else hi = mid;
  }
  const span = TRACK.len[hi] - TRACK.len[lo] || 1;
  const u = (d - TRACK.len[lo]) / span;
  const x = TRACK.x[lo] + (TRACK.x[hi] - TRACK.x[lo]) * u;
  const z = TRACK.z[lo] + (TRACK.z[hi] - TRACK.z[lo]) * u;
  const h = Math.hypot(TRACK.x[hi] - TRACK.x[lo], TRACK.z[hi] - TRACK.z[lo]) || 1;
  return { x, z, dx: (TRACK.x[hi] - TRACK.x[lo]) / h, dz: (TRACK.z[hi] - TRACK.z[lo]) / h };
}

/** Sample the centre line evenly (for drawing the road). The last point repeats the first. */
export function trackPoints(count: number): TrackPoint[] {
  return Array.from({ length: count + 1 }, (_, i) => trackAt(i / count));
}

// ---------- the cars ----------

const STYLE_BONUS: Record<BodyStyle, number> = { supercar: 0.02, coupe: 0.01, sedan: 0, hatch: -0.005, suv: -0.01, limo: -0.015 };

/** What a race needs to know about a car. `topKmh` is optional: without it a car races like an average car of its tier. */
export type Racer = Pick<Car, 'tier' | 'style'> & { topKmh?: number };

/** How much one km/h of top speed, above or below the average for the car's tier, adds to or takes from its rating. */
export const EDGE_PER_KMH = 0.0004;
/** The most a car's real top speed can add or take away. */
export const MAX_EDGE = 0.035;

const TIER_AVG_KMH: Record<number, number> = (() => {
  const sum: Record<number, { s: number; n: number }> = {};
  for (const c of CARS) {
    if (!c.topKmh) continue;
    const t = (sum[c.tier] ??= { s: 0, n: 0 });
    t.s += c.topKmh;
    t.n++;
  }
  return Object.fromEntries(Object.entries(sum).map(([tier, t]) => [tier, t.s / t.n]));
})();

/**
 * The edge a car gets from its real top speed compared with the other cars of its tier. Cars of one tier are otherwise equal, so this is
 * what lets a Jesko usually beat a LaFerrari. Zero for a car with no known speed (it races like an average car of its tier).
 */
export function speedEdge(car: Racer): number {
  const avg = TIER_AVG_KMH[car.tier];
  if (!car.topKmh || avg == null) return 0;
  return Math.max(-MAX_EDGE, Math.min(MAX_EDGE, (car.topKmh - avg) * EDGE_PER_KMH));
}

/** How quick a car is: about 0.93 for a starter hatchback to about 1.08 for a hypercar, nudged by its real top speed. */
export function rating(car: Racer): number {
  return 1 + (car.tier - 3.5) * 0.012 + STYLE_BONUS[car.style] + speedEdge(car);
}

// ---------- seeded luck ----------

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rand01(key: string): number {
  let a = hash(key) + 0x6d2b79f5;
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}

// ---------- one Grand Prix ----------

interface GrandPrix {
  /** How long it lasts, in ms, including the celebration. */
  durationMs: number;
  /** When each car crossed the line after LAPS laps (ms from the start of this Grand Prix). */
  finishMs: [number, number];
  winner: 0 | 1;
  /** Both cars' distance in laps, every DT seconds: [a0, b0, a1, b1, ...]. */
  samples: Float32Array;
}

function simulate(seed: string, gp: number, ra: number, rb: number): GrandPrix {
  const ratings = [ra, rb];
  // The car on pole alternates, so neither always gets the better start.
  const pole = gp % 2 === 0 ? 0 : 1;
  const pos = [pole === 0 ? 0 : -0.012, pole === 1 ? 0 : -0.012];
  const form = [0, 1].map((i) => 1 + 0.09 * (rand01(`${seed}|${gp}|${i}|form`) * 2 - 1));
  const out: number[] = [pos[0], pos[1]];
  const finish: [number, number] = [Infinity, Infinity];
  const hold = (CELEBRATE_S * 1000) / (DT * 1000);
  let endStep = Infinity;
  for (let k = 1; k < 20000; k++) {
    const s = (k - 1) * DT;
    const sector = Math.floor(s / SECTOR_S);
    const lead = Math.max(pos[0], pos[1]);
    const prev = [pos[0], pos[1]];
    for (let i = 0; i < 2; i++) {
      const n = rand01(`${seed}|${gp}|${i}|${sector}`);
      let m = ratings[i] * form[i] * (1 + 0.06 * (n * 2 - 1));
      // now and then a surge or a slip, for a change of lead
      const e = rand01(`${seed}|${gp}|${i}|${sector}|e`);
      if (e < 0.06) m *= 0.9;
      else if (e > 0.94) m *= 1.1;
      const gap = lead - pos[i];
      if (gap > 0) m *= 1 + Math.min(0.05, gap * 0.8); // the car behind catches up a little
      if (gap > 0 && gap < 0.025) m *= 1.02; // and gets a tow
      pos[i] += (m / LAP_S) * DT;
    }
    out.push(pos[0], pos[1]);
    for (let i = 0; i < 2; i++) {
      if (finish[i] === Infinity && pos[i] >= LAPS) {
        // when exactly it crossed the line inside this step
        const f = (LAPS - prev[i]) / (pos[i] - prev[i] || 1);
        finish[i] = ((k - 1) + f) * DT * 1000;
      }
    }
    if (endStep === Infinity && (finish[0] !== Infinity || finish[1] !== Infinity)) endStep = k + hold;
    if (k >= endStep) break;
  }
  const winner: 0 | 1 = finish[0] < finish[1] ? 0 : finish[1] < finish[0] ? 1 : pole;
  const first = Math.min(finish[0], finish[1]);
  return { durationMs: first + CELEBRATE_S * 1000, finishMs: finish, winner, samples: Float32Array.from(out) };
}

// ---------- a whole race (a series of Grands Prix) ----------

export interface CarRun {
  /** Total distance this Grand Prix, in laps (can pass LAPS during the celebration). */
  dist: number;
  /** Lap number to show, 1..LAPS. */
  lap: number;
  /** Has crossed the line after the last lap. */
  finished: boolean;
}

export interface RaceState {
  /** Grand Prix number, starting at 1. */
  gp: number;
  cars: [CarRun, CarRun];
  /** Who is ahead right now. */
  leader: 0 | 1;
  /** How far ahead, in laps. */
  gapLaps: number;
  /** Grands Prix won so far by each car. */
  wins: [number, number];
  /** True while the winner is being celebrated. */
  celebrating: boolean;
  /** Winner of the Grand Prix being celebrated, else null. */
  justWon: 0 | 1 | null;
}

export interface Race {
  at(ms: number): RaceState;
}

export function createRace(seed: string, a: Racer, b: Racer): Race {
  const ra = rating(a);
  const rb = rating(b);
  const gps: GrandPrix[] = [];
  const starts: number[] = [];

  const ensure = (idx: number) => {
    while (gps.length <= idx) {
      const g = gps.length;
      gps.push(simulate(seed, g, ra, rb));
      starts.push(g === 0 ? 0 : starts[g - 1] + gps[g - 1].durationMs);
    }
  };

  return {
    at(ms: number): RaceState {
      const t = Math.max(0, ms);
      let idx = 0;
      ensure(0);
      // find the Grand Prix this moment is in, simulating more as needed
      for (;;) {
        ensure(idx);
        if (t < starts[idx] + gps[idx].durationMs) break;
        idx++;
      }
      const g = gps[idx];
      const local = t - starts[idx];
      const k = Math.min(g.samples.length / 2 - 2, Math.max(0, Math.floor(local / (DT * 1000))));
      const u = Math.min(1, Math.max(0, (local - k * DT * 1000) / (DT * 1000)));
      const d = (i: 0 | 1) => g.samples[k * 2 + i] + (g.samples[(k + 1) * 2 + i] - g.samples[k * 2 + i]) * u;
      const dist: [number, number] = [d(0), d(1)];
      const run = (i: 0 | 1): CarRun => ({ dist: dist[i], lap: Math.min(LAPS, Math.max(1, Math.floor(dist[i]) + 1)), finished: local >= g.finishMs[i] });
      let w0 = 0;
      let w1 = 0;
      for (let j = 0; j < idx; j++) {
        if (gps[j].winner === 0) w0++;
        else w1++;
      }
      const winnerDone = local >= g.finishMs[g.winner];
      if (winnerDone) {
        if (g.winner === 0) w0++;
        else w1++;
      }
      const leader: 0 | 1 = dist[0] >= dist[1] ? 0 : 1;
      return {
        gp: idx + 1,
        cars: [run(0), run(1)],
        leader,
        gapLaps: Math.abs(dist[0] - dist[1]),
        wins: [w0, w1],
        celebrating: winnerDone,
        justWon: winnerDone ? g.winner : null,
      };
    },
  };
}

/** The result to show when a session ends: Grands Prix won by each car, and who is ahead overall. Ties go to whoever is ahead on the track. */
export interface RaceResult {
  wins: [number, number];
  /** 0 or 1: the overall winner. */
  winner: 0 | 1;
  /** True when the overall wins are level and the track position settled it. */
  photoFinish: boolean;
  /** How many Grands Prix were won in total. */
  grandPrix: number;
}

export function raceResult(seed: string, a: Racer, b: Racer, ms: number): RaceResult {
  const s = createRace(seed, a, b).at(ms);
  const tie = s.wins[0] === s.wins[1];
  const winner: 0 | 1 = tie ? s.leader : s.wins[0] > s.wins[1] ? 0 : 1;
  return { wins: s.wins, winner, photoFinish: tie, grandPrix: s.wins[0] + s.wins[1] };
}

/** Whether the slower car won a Grand Prix: the "upset" moment. */
export function isUpset(a: Racer, b: Racer, winner: 0 | 1): boolean {
  const ra = rating(a);
  const rb = rating(b);
  if (Math.abs(ra - rb) < 0.02) return false;
  return winner === 0 ? ra < rb : rb < ra;
}

// ---------- the debut race ----------

/** After a car is finished, how long its completed picture stays before it rolls out onto the track. */
export const DEBUT_DELAY_MS = 5000;
/** A debut that ran for less than this isn't worth a result card. */
export const DEBUT_MIN_RESULT_MS = 15_000;

/**
 * The race clock for a car's debut: how long it has been racing since it was finished. A car being built finishes once enough focus time
 * has gone in (what carried over from earlier sessions plus this session's study time). Returns null while the car is still being built
 * or is still showing its finished picture.
 */
export function debutClock(studiedMs: number, builtBeforeMs: number, buildNeededMs: number): number | null {
  const toFinish = Math.max(0, buildNeededMs - builtBeforeMs);
  const clock = studiedMs - toFinish - DEBUT_DELAY_MS;
  return clock >= 0 ? clock : null;
}
