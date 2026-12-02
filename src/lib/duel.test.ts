import { describe, expect, it } from 'vitest';
import { DUEL_SPEED, duelSetup, duelWinner } from './duel';
import { createRace } from './race';
import { carById } from '../data/cars';

const nano = carById('tata-nano')!;
const porsche = carById('porsche-911')!;

describe('a friend duel', () => {
  it('is the same race for both friends, whoever starts it', () => {
    const mine = duelSetup('2026-12-02', nano, porsche);
    const theirs = duelSetup('2026-12-02', porsche, nano);
    expect(theirs.seed).toBe(mine.seed);
    expect(theirs.carA.id).toBe(mine.carA.id);
    expect(theirs.carB.id).toBe(mine.carB.id);
    const a = createRace(mine.seed, mine.carA, mine.carB).at(60_000);
    const b = createRace(theirs.seed, theirs.carA, theirs.carB).at(60_000);
    expect(b).toEqual(a);
  });

  it('agrees on who won, from each side', () => {
    const mine = duelSetup('2026-12-02', nano, porsche);
    const theirs = duelSetup('2026-12-02', porsche, nano);
    for (const w of [0, 1] as const) {
      const youSee = duelWinner(w, mine.mineIsA);
      const theySee = duelWinner(w, theirs.mineIsA);
      expect(youSee === 'you' ? theySee === 'them' : theySee === 'you').toBe(true);
    }
  });

  it('changes with the day and with each rematch', () => {
    const a = duelSetup('2026-12-02', nano, porsche).seed;
    expect(duelSetup('2026-12-03', nano, porsche).seed).not.toBe(a);
    expect(duelSetup('2026-12-02', nano, porsche, 1).seed).not.toBe(a);
  });

  it('copes with both friends racing the same model', () => {
    const d = duelSetup('2026-12-02', nano, nano);
    expect(d.carA.id).toBe(d.carB.id);
    expect(d.mineIsA).toBe(true);
  });

  it('finishes a Grand Prix in under a minute at duel speed', () => {
    const d = duelSetup('2026-12-02', nano, porsche);
    const r = createRace(d.seed, d.carA, d.carB);
    let at = 0;
    while (!r.at(at).celebrating) at += 250;
    expect(at / DUEL_SPEED).toBeLessThan(60_000);
  });
});
