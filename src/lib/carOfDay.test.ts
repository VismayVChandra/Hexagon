import { describe, expect, it } from 'vitest';
import { addDays } from './time';
import { carIdOfDay, playedOrder, shuffleFor } from './carOfDay';
import { CAR_STORIES } from '../data/carStories';
import { CARS, carById } from '../data/cars';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `car-${i}`);

describe('car of the day', () => {
  it('is the same car for everyone on the same day, whatever order the cars are listed in', () => {
    const a = ids(30);
    const b = [...a].reverse();
    expect(carIdOfDay('2026-12-02', a)).toBe(carIdOfDay('2026-12-02', b));
    expect(carIdOfDay('2026-12-02', a)).toBe(carIdOfDay('2026-12-02', a));
  });

  it('follows the played order of each round, day by day', () => {
    const pool = ids(7);
    const start = '2026-01-01';
    for (let d = 0; d < 7 * 6; d++) {
      const round = Math.floor(d / 7);
      expect(carIdOfDay(addDays(start, d), pool)).toBe(playedOrder(pool, round)[d - round * 7]);
    }
  });

  it('shows every car once in each round', () => {
    for (const n of [2, 3, 7, 30]) {
      for (let round = 0; round < 25; round++) expect([...playedOrder(ids(n), round)].sort()).toEqual([...ids(n)].sort());
    }
  });

  it('never shows the same car two days running, including across rounds', () => {
    for (const n of [2, 3, 5, 30]) {
      const pool = ids(n);
      let prev: string | undefined;
      for (let d = 0; d < 600; d++) {
        const id = carIdOfDay(addDays('2026-01-01', d), pool);
        expect(id).not.toBe(prev);
        prev = id;
      }
    }
  });

  it('copes with an empty pool and a single car, and with days before the start', () => {
    expect(carIdOfDay('2026-12-02', [])).toBeUndefined();
    expect(carIdOfDay('2026-12-02', ['only'])).toBe('only');
    expect(carIdOfDay('2025-06-01', ids(5))).toBeDefined();
  });

  it('shuffles differently in different rounds', () => {
    const pool = ids(10);
    expect(shuffleFor(pool, 0)).not.toEqual(shuffleFor(pool, 1));
  });
});

describe('the stories', () => {
  it('belong to real cars and are complete', () => {
    for (const [id, s] of Object.entries(CAR_STORIES)) {
      expect(carById(id), id).toBeDefined();
      expect(s.tag.length, id).toBeGreaterThan(5);
      const words = s.story.trim().split(/\s+/).length;
      expect(words, `${id} story length`).toBeGreaterThanOrEqual(40);
      expect(words, `${id} story length`).toBeLessThanOrEqual(120);
      expect(s.facts, id).toHaveLength(3);
      for (const f of s.facts) expect(f.length, id).toBeGreaterThan(8);
      expect(s.pill.length, id).toBeGreaterThan(60);
      expect(s.pill.length, id).toBeLessThan(200);
      // two sentences: the story point, then the action
      expect((s.pill.match(/[.!?](\s|$)/g) ?? []).length, id).toBeGreaterThanOrEqual(2);
    }
  });

  it('cover at least thirty cars', () => {
    expect(Object.keys(CAR_STORIES).length).toBeGreaterThanOrEqual(30);
    expect(CARS.length).toBeGreaterThan(100);
  });
});
