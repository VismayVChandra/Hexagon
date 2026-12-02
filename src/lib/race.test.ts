import { describe, expect, it } from 'vitest';
import { CARS, carById } from '../data/cars';
import { CELEBRATE_S, DEBUT_DELAY_MS, LAPS, LAP_S, MAX_EDGE, TRACK_LEN, createRace, debutClock, isUpset, rating, raceResult, speedEdge, trackAt, trackPoints } from './race';

const hatch = { tier: 1 as const, style: 'hatch' as const };
const hyper = { tier: 6 as const, style: 'supercar' as const };
const suv = { tier: 3 as const, style: 'suv' as const };
const sedan = { tier: 3 as const, style: 'sedan' as const };

describe('the track', () => {
  it('is a closed loop of the intended length that never doubles back', () => {
    const a = trackAt(0);
    const b = trackAt(1);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1e-6);
    const pts = trackPoints(400);
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    expect(len).toBeGreaterThan(TRACK_LEN * 0.99);
    expect(len).toBeLessThan(TRACK_LEN * 1.01);
    for (const p of pts) expect(Math.hypot(p.dx, p.dz)).toBeCloseTo(1, 3);
  });

  it('wraps around: lap 2.25 is the same place as lap 0.25', () => {
    const a = trackAt(0.25);
    const b = trackAt(2.25);
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(a.z).toBeCloseTo(b.z, 6);
  });
});

describe('car ratings', () => {
  it('rank better tiers and sportier bodies higher, within a narrow band', () => {
    expect(rating(hyper)).toBeGreaterThan(rating(sedan));
    expect(rating(sedan)).toBeGreaterThan(rating(hatch));
    expect(rating(sedan)).toBeGreaterThan(rating(suv));
    expect(rating(hatch)).toBeGreaterThan(0.9);
    expect(rating(hyper)).toBeLessThan(1.12);
  });
});

describe('a race', () => {
  it('is the same every time for the same seed, and different for another seed', () => {
    const s1 = createRace('ses_1', hatch, hyper).at(90_000);
    const s2 = createRace('ses_1', hatch, hyper).at(90_000);
    expect(s2).toEqual(s1);
    const s3 = createRace('ses_2', hatch, hyper).at(90_000);
    expect(s3.cars[0].dist).not.toBe(s1.cars[0].dist);
  });

  it('only moves forward, and the cars start together', () => {
    const r = createRace('ses_a', sedan, suv);
    const start = r.at(0);
    expect(start.gp).toBe(1);
    expect(start.cars[0].dist).toBeLessThan(0.02);
    let last = -1;
    for (let ms = 0; ms <= 120_000; ms += 500) {
      const d = r.at(ms).cars[0].dist;
      expect(d).toBeGreaterThanOrEqual(last);
      last = d;
    }
  });

  it('takes about LAPS x LAP_S seconds, then celebrates, then starts the next Grand Prix', () => {
    const r = createRace('ses_b', sedan, sedan);
    const nominal = LAPS * LAP_S * 1000;
    expect(r.at(nominal * 0.5).wins).toEqual([0, 0]);
    // somebody crosses the line close to the nominal time
    let at = 0;
    while (!r.at(at).celebrating) at += 250;
    expect(at).toBeGreaterThan(nominal * 0.8);
    expect(at).toBeLessThan(nominal * 1.2);
    const done = r.at(at);
    expect(done.wins[0] + done.wins[1]).toBe(1);
    expect(done.justWon).not.toBeNull();
    // after the celebration, a new Grand Prix with fresh positions
    const next = r.at(at + (CELEBRATE_S + 12) * 1000);
    expect(next.gp).toBe(2);
    expect(next.celebrating).toBe(false);
    expect(next.cars[0].dist).toBeLessThan(0.5);
    expect(next.wins[0] + next.wins[1]).toBe(1);
  });

  it('never loses a win when asked about an earlier or later time', () => {
    const r = createRace('ses_c', hatch, hyper);
    let wins = 0;
    for (let ms = 0; ms <= 40 * 60_000; ms += 5_000) {
      const w = r.at(ms).wins;
      const total = w[0] + w[1];
      expect(total).toBeGreaterThanOrEqual(wins);
      wins = total;
    }
    expect(wins).toBeGreaterThanOrEqual(10);
  });

  it('lets the better car win most of the time, but not always', () => {
    let hyperWins = 0;
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const s = createRace(`seed${i}`, hatch, hyper).at(4 * 60_000);
      if (s.wins[0] + s.wins[1] === 0) continue;
      n++;
      if (s.wins[1] > s.wins[0]) hyperWins++;
    }
    const share = hyperWins / n;
    expect(share).toBeGreaterThan(0.7);
    expect(share).toBeLessThan(0.97);
  });

  it('keeps similar cars close: roughly even wins between equals', () => {
    let aWins = 0;
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const s = createRace(`eq${i}`, sedan, sedan).at(4 * 60_000);
      if (s.wins[0] + s.wins[1] === 0) continue;
      n++;
      if (s.wins[0] > s.wins[1]) aWins++;
    }
    expect(aWins / n).toBeGreaterThan(0.38);
    expect(aWins / n).toBeLessThan(0.62);
  });
});

describe('the result', () => {
  it('names the overall winner, and settles a tie by who is ahead on the track', () => {
    const r = raceResult('ses_r', hatch, hyper, 30 * 60_000);
    expect(r.grandPrix).toBe(r.wins[0] + r.wins[1]);
    expect(r.grandPrix).toBeGreaterThan(5);
    expect(r.winner).toBe(r.wins[0] > r.wins[1] ? 0 : r.wins[1] > r.wins[0] ? 1 : r.winner);
    const early = raceResult('ses_r', hatch, hyper, 20_000);
    expect(early.grandPrix).toBe(0);
    expect(early.photoFinish).toBe(true);
    expect([0, 1]).toContain(early.winner);
  });

  it('calls it an upset only when the clearly slower car wins', () => {
    expect(isUpset(hatch, hyper, 0)).toBe(true);
    expect(isUpset(hatch, hyper, 1)).toBe(false);
    expect(isUpset(sedan, suv, 1)).toBe(false); // close in rating: not an upset
  });
});

describe('the debut clock', () => {
  const MIN = 60_000;
  it('stays null until the car is finished and its finished picture has been shown', () => {
    // 25-minute car, nothing built before: finished after 25 minutes of study
    expect(debutClock(10 * MIN, 0, 25 * MIN)).toBeNull();
    expect(debutClock(25 * MIN, 0, 25 * MIN)).toBeNull();
    expect(debutClock(25 * MIN + DEBUT_DELAY_MS - 1, 0, 25 * MIN)).toBeNull();
    expect(debutClock(25 * MIN + DEBUT_DELAY_MS, 0, 25 * MIN)).toBe(0);
  });

  it('counts what was built in earlier sessions', () => {
    // 3 hours needed, 2h50 already in: finishes 10 minutes into this session
    expect(debutClock(10 * MIN, 170 * MIN, 180 * MIN)).toBeNull();
    expect(debutClock(10 * MIN + DEBUT_DELAY_MS + 2000, 170 * MIN, 180 * MIN)).toBe(2000);
  });

  it('is already running for a car that was finished before the session started', () => {
    expect(debutClock(DEBUT_DELAY_MS + 500, 999 * MIN, 25 * MIN)).toBe(500);
  });
});

describe('real-world speed', () => {
  const car = (id: string) => carById(id)!;

  it('gives no edge to a car with no known speed, so it races like an average car of its tier', () => {
    expect(speedEdge(hyper)).toBe(0);
    expect(speedEdge({ ...hyper, topKmh: 0 })).toBe(0);
    expect(rating(hyper)).toBeCloseTo(1 + 2.5 * 0.012 + 0.02, 10);
  });

  it('puts faster cars of the same tier ahead, and never lets the edge outgrow the cap', () => {
    expect(rating(car('koenigsegg-jesko'))).toBeGreaterThan(rating(car('bugatti-chiron')));
    expect(rating(car('bugatti-chiron'))).toBeGreaterThan(rating(car('ferrari-laferrari')));
    for (const c of CARS) expect(Math.abs(speedEdge(c))).toBeLessThanOrEqual(MAX_EDGE);
  });

  it('keeps tiers in order: the quickest car of a tier does not out-rate the average car of the next tier up', () => {
    const best = (n: number) => Math.max(...CARS.filter((c) => c.tier === n).map(rating));
    const avg = (n: number) => CARS.filter((c) => c.tier === n).reduce((t, c) => t + rating(c), 0) / CARS.filter((c) => c.tier === n).length;
    for (let n = 1; n < 6; n++) expect(avg(n + 1)).toBeGreaterThan(avg(n));
    expect(best(1)).toBeLessThan(avg(2) + 0.04);
  });

  it('makes the Jesko usually beat the LaFerrari over a long race, but not always', () => {
    let jesko = 0;
    let total = 0;
    for (let i = 0; i < 60; i++) {
      const s = createRace(`speed${i}`, car('koenigsegg-jesko'), car('ferrari-laferrari')).at(40 * 60_000);
      jesko += s.wins[0];
      total += s.wins[0] + s.wins[1];
    }
    expect(jesko / total).toBeGreaterThan(0.62);
    expect(jesko / total).toBeLessThan(0.85);
  });

  it('counts a slower car beating a faster one of the same tier as an upset', () => {
    expect(isUpset(car('ferrari-laferrari'), car('koenigsegg-jesko'), 0)).toBe(true);
    expect(isUpset(car('ferrari-laferrari'), car('koenigsegg-jesko'), 1)).toBe(false);
  });

  it('still gives the same race for the same seed and cars', () => {
    const a = createRace('same', car('koenigsegg-jesko'), car('bugatti-chiron')).at(300_000);
    const b = createRace('same', car('koenigsegg-jesko'), car('bugatti-chiron')).at(300_000);
    expect(a).toEqual(b);
  });
});
