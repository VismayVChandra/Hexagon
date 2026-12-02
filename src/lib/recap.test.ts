import { describe, expect, it } from 'vitest';
import { buildRecap, recapOffer, recapSummary, weekdayOf } from './recap';
import type { StudySession } from '../types';

const MIN = 60_000;
// Monday 23 Nov to Sunday 29 Nov 2026 is the week we look at.
const WEEK = '2026-11-23';
const at = (day: string, hour = 10) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime();
const NOW = at('2026-11-30', 9); // Monday after

function s(day: string, minutes: number, extra: Partial<StudySession> = {}, hour = 10): StudySession {
  return { id: `${day}-${minutes}-${hour}-${JSON.stringify(extra)}`, subjectId: 'a', topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt: at(day, hour), endedAt: at(day, hour) + minutes * MIN, studiedMs: minutes * MIN, breakMs: 0, friendIds: [], ...extra } as StudySession;
}

describe('a week’s recap', () => {
  const week = [s('2026-11-23', 60), s('2026-11-24', 30), s('2026-11-26', 90, {}, 20), s('2026-11-26', 5, { manual: true }, 21), s('2026-11-29', 10)];

  it('adds up the time, sessions, study days and honey', () => {
    const r = buildRecap(week, WEEK, NOW);
    expect(r.focusMs).toBe((60 + 30 + 90 + 5 + 10) * MIN);
    expect(r.sessions).toBe(5);
    expect(r.studyDays).toBe(4); // Mon, Tue, Thu, Sun (ten minutes counts)
    expect(r.cells).toBe(Math.floor((60 + 30 + 90 + 10) / 5)); // hand-logged time earns no honey
    expect(r.perDay).toEqual([60 * MIN, 30 * MIN, 0, 95 * MIN, 0, 0, 10 * MIN]);
    expect(r.inProgress).toBe(false);
  });

  it('finds the best day, the best time of day and the longest session', () => {
    const r = buildRecap(week, WEEK, NOW);
    expect(r.bestDay).toEqual({ day: '2026-11-26', ms: 95 * MIN });
    expect(weekdayOf('2026-11-26', WEEK)).toBe('Thursday');
    expect(r.bestPart?.id).toBe('morning'); // 100 minutes at 10 am against 90 at 8 pm
    expect(r.longestMs).toBe(90 * MIN);
  });

  it('leaves out other weeks and sample data', () => {
    const r = buildRecap([...week, s('2026-11-16', 600), s('2026-11-30', 600), s('2026-11-25', 600, { demo: true })], WEEK, NOW);
    expect(r.focusMs).toBe((60 + 30 + 90 + 5 + 10) * MIN);
  });

  it('compares with the week before', () => {
    const r = buildRecap([...week, s('2026-11-17', 100), s('2026-11-10', 900)], WEEK, NOW); // 195 minutes vs 100 (and an even bigger week before that)
    expect(r.prevFocusMs).toBe(100 * MIN);
    expect(r.changePct).toBe(95);
    expect(r.recordWeek).toBe(false);
    expect(r.headline).toBe('Up 95% on the week before');
    expect(buildRecap(week, WEEK, NOW).changePct).toBeNull(); // nothing before to compare with
  });

  it('knows a record week, and a lighter one', () => {
    expect(buildRecap([...week, s('2026-11-17', 100)], WEEK, NOW).recordWeek).toBe(true);
    expect(buildRecap([...week, s('2026-11-17', 100)], WEEK, NOW).headline).toBe('Your best week yet'); // a record beats the plain "up" line
    const light = buildRecap([...week, s('2026-11-17', 600)], WEEK, NOW);
    expect(light.recordWeek).toBe(false);
    expect(light.headline).toMatch(/lighter week/i);
  });

  it('says what a quiet or unfinished week is', () => {
    expect(buildRecap([], WEEK, NOW).headline).toMatch(/quiet week/i);
    const midWeek = buildRecap([], WEEK, at('2026-11-25'));
    expect(midWeek.inProgress).toBe(true);
    expect(midWeek.headline).toMatch(/fresh week/i);
    // A week still going isn't compared with a whole one, and is never called lighter.
    const going = buildRecap([s('2026-11-23', 30), s('2026-11-17', 600)], WEEK, at('2026-11-25'));
    expect(going.changePct).toBeNull();
    expect(going.headline).toMatch(/good start/i);
  });

  it('shows no subject names or ids anywhere', () => {
    expect(JSON.stringify(buildRecap(week, WEEK, NOW))).not.toContain('"a"');
  });
});

describe('when the Home card offers it', () => {
  const when = (day: string, hour: number) => recapOffer(at(day, hour));

  it('on Sunday evening for the week that is ending', () => {
    expect(when('2026-11-29', 18)).toEqual({ weekStart: '2026-11-23', label: 'This week' });
    expect(when('2026-11-29', 12)).toBeNull();
  });

  it('on Monday and Tuesday for the week that just ended', () => {
    expect(when('2026-11-30', 8)).toEqual({ weekStart: '2026-11-23', label: 'Last week' });
    expect(when('2026-12-01', 20)).toEqual({ weekStart: '2026-11-23', label: 'Last week' });
  });

  it('not for the rest of the week', () => {
    for (const day of ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']) expect(when(day, 12)).toBeNull();
  });
});

describe('the share summary', () => {
  it('has the headline numbers and no more', () => {
    const r = buildRecap([s('2026-11-23', 90), s('2026-11-24', 30)], WEEK, NOW);
    const sum = recapSummary(r);
    expect(sum.big).toBe('2h');
    expect(sum.stats.map((x) => x.label)).toEqual(['Honey cells', 'Study days', 'Best day', 'League']);
    expect(sum.stats[1].value).toBe('2 of 7');
    expect(sum.stats[2].value).toBe('Mon');
  });
});
