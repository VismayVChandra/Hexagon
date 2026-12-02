import { describe, expect, it } from 'vitest';
import { carById } from '../data/cars';
import { LEAGUES, bestCar, board, finalRival, daysLeftInWeek, demoWeekCells, leagueFor, movement, trimHistory, weekCells, weekHistory } from './league';
import type { StudySession } from '../types';

const MIN = 60_000;
// Saturday 28 Nov 2026. That week started on Monday 23 Nov.
const NOW = new Date('2026-11-28T12:00:00').getTime();
const at = (day: string) => new Date(`${day}T10:00:00`).getTime();

function session(day: string, minutes: number, extra: Partial<StudySession> = {}): StudySession {
  return { id: `${day}-${minutes}`, subjectId: 'a', topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt: at(day), endedAt: at(day) + minutes * MIN, studiedMs: minutes * MIN, breakMs: 0, friendIds: [], ...extra } as StudySession;
}

describe('league tiers', () => {
  it('start at Seed and rise with the week\u2019s honey', () => {
    expect(leagueFor(0).league.id).toBe('seed');
    expect(leagueFor(11).league.id).toBe('seed');
    expect(leagueFor(12).league.id).toBe('bronze');
    expect(leagueFor(72).league.id).toBe('gold');
    expect(leagueFor(500).league.id).toBe('master');
  });

  it('say how far the next tier is', () => {
    const s = leagueFor(24);
    expect(s.league.id).toBe('bronze');
    expect(s.next?.id).toBe('silver');
    expect(s.toNext).toBe(12);
    expect(s.progress).toBeCloseTo(0.5);
    expect(leagueFor(999).next).toBeNull();
    expect(leagueFor(999).progress).toBe(1);
  });

  it('are in order, so the thresholds only go up', () => {
    for (let i = 1; i < LEAGUES.length; i++) expect(LEAGUES[i].cells).toBeGreaterThan(LEAGUES[i - 1].cells);
  });
});

describe('a week\u2019s honey', () => {
  it('counts a cell per 5 minutes, Monday to Sunday', () => {
    const s = [session('2026-11-23', 30), session('2026-11-28', 27), session('2026-11-22', 600)];
    expect(weekCells(s, '2026-11-23')).toBe(Math.floor(57 / 5));
    expect(weekCells(s, '2026-11-16')).toBe(120);
  });

  it('leaves out typed-in and sample sessions', () => {
    const s = [session('2026-11-24', 60), session('2026-11-24', 60, { manual: true }), session('2026-11-24', 60, { demo: true })];
    expect(weekCells(s, '2026-11-23')).toBe(12);
  });

  it('lists this week and the ones before, newest first', () => {
    const h = weekHistory([session('2026-11-24', 60), session('2026-11-17', 180)], NOW, 3);
    expect(h.map((r) => r.weekStart)).toEqual(['2026-11-23', '2026-11-16', '2026-11-09']);
    expect(h.map((r) => r.cells)).toEqual([12, 36, 0]);
    expect(h[0].current).toBe(true);
    expect(h[1].current).toBe(false);
    expect(h[1].league.id).toBe('silver');
  });

  it('leaves out the empty weeks from before you started, but keeps this week and last', () => {
    const only = trimHistory(weekHistory([session('2026-11-24', 60)], NOW, 8));
    expect(only.map((r) => r.weekStart)).toEqual(['2026-11-23', '2026-11-16']);
    const older = trimHistory(weekHistory([session('2026-11-24', 60), session('2026-11-03', 60)], NOW, 8));
    expect(older.map((r) => r.weekStart)).toEqual(['2026-11-23', '2026-11-16', '2026-11-09', '2026-11-02']);
  });

  it('says whether the league rose, stayed or fell', () => {
    expect(movement(40, 5)).toBe('up');
    expect(movement(14, 20)).toBe('same');
    expect(movement(0, 80)).toBe('down');
  });

  it('counts the days left, today included', () => {
    expect(daysLeftInWeek(new Date('2026-11-23T08:00:00').getTime())).toBe(7);
    expect(daysLeftInWeek(NOW)).toBe(2);
    expect(daysLeftInWeek(new Date('2026-11-29T23:00:00').getTime())).toBe(1);
  });
});

describe('the friends table', () => {
  it('puts the most honey first and marks you', () => {
    const rows = board({ name: 'Me', cells: 40 }, [{ id: 'a', name: 'Ava', cells: 90 }, { id: 'b', name: 'Ben', cells: 10 }]);
    expect(rows.map((r) => r.name)).toEqual(['Ava', 'Me', 'Ben']);
    expect(rows.map((r) => r.place)).toEqual([1, 2, 3]);
    expect(rows.find((r) => r.me)?.league.id).toBe('silver');
  });

  it('shares a place when honey is level, then carries on', () => {
    const rows = board({ name: 'Me', cells: 20 }, [{ id: 'a', name: 'Ava', cells: 20 }, { id: 'b', name: 'Ben', cells: 5 }]);
    expect(rows.map((r) => r.place)).toEqual([1, 1, 3]);
    expect(rows[0].me).toBe(true);
  });

  it('keeps sharing a place through a long run of level scores', () => {
    const rows = board({ name: 'Me', cells: 50 }, ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, cells: 0 })));
    expect(rows.map((r) => r.place)).toEqual([1, 2, 2, 2, 2]);
  });

  it('is just you when there are no friends', () => {
    const rows = board({ name: 'Me', cells: 0 }, []);
    expect(rows).toHaveLength(1);
    expect(rows[0].place).toBe(1);
  });
});

describe('simulated friends', () => {
  it('stay the same for the same moment and grow through the week', () => {
    expect(demoWeekCells('f1', NOW)).toBe(demoWeekCells('f1', NOW));
    const monday = new Date('2026-11-23T09:00:00').getTime();
    expect(demoWeekCells('f1', NOW)).toBeGreaterThan(demoWeekCells('f1', monday));
  });
});

describe('the weekly Grand Final', () => {
  it('gives a rival from the tier that matches the league', () => {
    LEAGUES.forEach((l, i) => expect(finalRival('2026-11-23', l.id).tier).toBe(Math.min(6, i + 1)));
  });

  it('keeps the same champion all week and changes it from week to week', () => {
    expect(finalRival('2026-11-23', 'gold').id).toBe(finalRival('2026-11-23', 'gold').id);
    const weeks = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'];
    expect(new Set(weeks.map((w) => finalRival(w, 'silver').id)).size).toBeGreaterThan(1);
  });

  it('falls back to the lowest tier for an unknown league', () => {
    expect(finalRival('2026-11-23', 'nonsense').tier).toBe(1);
  });

  it('enters your highest-tier car, the newest among equals', () => {
    const nano = carById('tata-nano')!;
    const porsche = carById('porsche-911')!;
    const bmw = carById('bmw-x1')!;
    expect(bestCar([])).toBeUndefined();
    expect(bestCar([{ car: nano, at: 5 }, { car: porsche, at: 1 }])?.id).toBe(porsche.id);
    expect(bestCar([{ car: bmw, at: 1 }, { car: carById('audi-q3')!, at: 9 }])?.id).toBe('audi-q3');
  });
});
