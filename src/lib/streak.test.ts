import { describe, expect, it } from 'vitest';
import { FREEZE_EVERY_CELLS, MAX_FREEZES, streakState } from './streak';
import { addDays } from './time';
import type { StudySession } from '../types';

const MIN = 60_000;
const TODAY = '2026-12-02';
const NOW = new Date(`${TODAY}T12:00:00`).getTime();
const at = (back: number) => new Date(`${addDays(TODAY, -back)}T10:00:00`).getTime();

function study(back: number, minutes: number, extra: Partial<StudySession> = {}): StudySession {
  return { id: `${back}-${minutes}-${Math.random()}`, subjectId: 'a', topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt: at(back), endedAt: at(back) + minutes * MIN, studiedMs: minutes * MIN, breakMs: 0, friendIds: [], ...extra } as StudySession;
}
/** One session of `minutes` on each of the given days (counted back from today). */
const days = (list: number[], minutes = 30) => list.map((d) => study(d, minutes));

describe('streaks without freezes', () => {
  it('starts at nothing', () => {
    const s = streakState([], NOW);
    expect(s).toMatchObject({ days: 0, todayDone: false, longest: 0, freezes: 0, atRisk: false });
  });

  it('counts consecutive days, and keeps a streak alive until today is over', () => {
    const s = streakState(days([3, 2, 1], 15), NOW);
    expect(s.days).toBe(3);
    expect(s.todayDone).toBe(false);
    expect(s.atRisk).toBe(true);
    expect(streakState(days([2, 1, 0], 15), NOW)).toMatchObject({ days: 3, todayDone: true, atRisk: false });
  });

  it('needs at least ten minutes in a day', () => {
    expect(streakState([study(1, 9)], NOW).days).toBe(0);
    expect(streakState([study(1, 10)], NOW).days).toBe(1);
  });

  it('is broken by a missed day when there is no freeze, and the longest is remembered', () => {
    const s = streakState(days([9, 8, 7, 6, 4, 3], 15), NOW);
    expect(s.days).toBe(0); // the gap on day 5, and nothing since day 3
    expect(s.longest).toBe(4);
    expect(streakState(days([9, 8, 7, 6, 4, 3, 2, 1], 15), NOW)).toMatchObject({ days: 4, longest: 4 });
  });
});

describe('streak freezes', () => {
  // Five days of an hour each is 60 cells, so two freezes are earned (24 cells each) and the stock is full.
  const solid = days([12, 11, 10, 9, 8], 60);

  it('are earned by honey: one for every 24 cells of timed focus', () => {
    expect(FREEZE_EVERY_CELLS).toBe(24);
    expect(streakState([study(1, 119)], NOW).freezes).toBe(0); // 23 cells
    expect(streakState([study(1, 120)], NOW).freezes).toBe(1); // 24 cells
  });

  it('cover a missed day, so the streak carries on', () => {
    const s = streakState([...solid, ...days([6, 5, 4, 3, 2, 1], 15)], NOW); // day 7 missed
    expect(s.frozenDays).toEqual([addDays(TODAY, -7)]);
    expect(s.days).toBe(11); // 5 + 6 studied days; the frozen day isn't counted
  });

  it('cover as many missed days as there are freezes in stock, and no more', () => {
    const twoMissed = streakState([...solid, ...days([5, 4, 3, 2, 1], 15)], NOW); // days 7 and 6 missed
    expect(twoMissed.frozenDays).toHaveLength(2);
    expect(twoMissed.days).toBe(10);
    const threeMissed = streakState([...solid, ...days([4, 3, 2, 1], 15)], NOW); // days 7, 6 and 5 missed
    expect(threeMissed.days).toBe(4); // the third missed day broke it
  });

  it('never stock more than two', () => {
    expect(MAX_FREEZES).toBe(2);
    expect(streakState(days([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 120), NOW).freezes).toBe(2);
  });

  it('are used up, and the next one is earned from fresh honey', () => {
    const used = streakState([study(9, 120), study(7, 15), ...days([6, 5, 4, 3, 2, 1], 15)], NOW); // 24 cells earned, day 8 missed
    expect(used.freezes).toBe(0);
    expect(used.cellsToNextFreeze).toBeGreaterThan(0);
    expect(used.cellsToNextFreeze).toBeLessThanOrEqual(FREEZE_EVERY_CELLS);
  });

  it('say how far the next one is, and nothing once the stock is full', () => {
    expect(streakState([study(1, 50)], NOW).cellsToNextFreeze).toBe(14); // 10 cells in
    expect(streakState(days([5, 4, 3, 2, 1], 60), NOW).cellsToNextFreeze).toBe(0); // 60 cells: both freezes in stock
  });

  it('can be told apart: yesterday covered, today still to do', () => {
    // Studied hard, missed yesterday, nothing yet today.
    const s = streakState([...days([5, 4, 3, 2], 120)], NOW);
    expect(s.savedYesterday).toBe(true);
    expect(s.atRisk).toBe(true);
    expect(s.days).toBe(4);
  });

  it('do not let hand-logged sessions earn freezes, though they count for the streak', () => {
    const manual = [study(1, 300, { manual: true })];
    const s = streakState(manual, NOW);
    expect(s.freezes).toBe(0);
    expect(s.days).toBe(1);
  });

  it('are replayed from the sessions, so the same history always gives the same answer', () => {
    const history = [...solid, ...days([6, 5, 3, 1], 15)];
    expect(streakState(history, NOW)).toEqual(streakState([...history].reverse(), NOW));
  });
});

describe('freezes bought in the shop', () => {
  // Studied 6 and 5 days ago (12 cells: nothing earned yet), missed 4 days ago, studied again on 3, 2 and 1.
  const history = [...days([6, 5], 30), ...days([3, 2, 1], 30)];

  it('cover a missed day if they were bought before it', () => {
    const bought = [addDays(TODAY, -5)];
    const s = streakState(history, NOW, bought);
    expect(s.days).toBe(5);
    expect(s.frozenDays).toEqual([addDays(TODAY, -4)]);
  });

  it('do nothing for a day that was already missed when they were bought', () => {
    expect(streakState(history, NOW, [addDays(TODAY, -3)]).days).toBe(3);
    expect(streakState(history, NOW).days).toBe(3);
  });

  it('never take the stock above two, and show up in the count', () => {
    const s = streakState(days([2, 1], 30), NOW, [addDays(TODAY, -2), addDays(TODAY, -2), addDays(TODAY, -2)]);
    expect(s.freezes).toBe(2);
    expect(streakState(days([2, 1], 30), NOW, [addDays(TODAY, -1)]).freezes).toBe(1);
  });
});

