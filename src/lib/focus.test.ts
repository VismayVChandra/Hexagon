import { describe, expect, it } from 'vitest';
import { examPhrase, focusChoices, focusReason, recommendFocus, tomorrowNudge } from './focus';
import type { Exam, StudySession, Subject } from '../types';

const subj = (id: string, name: string, demo = false): Subject => ({ id, name, color: 0, demo });
const exam = (id: string, subjectId: string, date: string, demo = false): Exam => ({ id, subjectId, date, notes: '', targetHours: 10, createdAt: 0, demo });
const ses = (subjectId: string, startedAt: number, demo = false): StudySession => ({ id: `${subjectId}-${startedAt}`, subjectId, topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt, endedAt: startedAt + 1, studiedMs: 1, breakMs: 0, friendIds: [], demo });

const TODAY = '2026-12-04';
const NOW = new Date(2026, 11, 4, 12).getTime();
const physics = subj('p', 'Physics');
const chem = subj('c', 'Chemistry');
const maths = subj('m', 'Maths');
const all = [physics, chem, maths];

describe('recommendFocus', () => {
  it('has nothing to say without subjects of the student’s own', () => {
    expect(recommendFocus([], [], [], TODAY)).toBeNull();
    expect(recommendFocus([subj('d', 'Sample', true)], [], [], TODAY)).toBeNull();
  });

  it('picks the subject with the nearest exam when it is within three weeks', () => {
    const pick = recommendFocus(all, [exam('1', 'p', '2026-12-20'), exam('2', 'c', '2026-12-08')], [ses('m', NOW - 1000)], TODAY);
    expect(pick).toMatchObject({ reason: 'exam', examDays: 4 });
    expect(pick?.subject.id).toBe('c');
  });

  it('counts an exam today but not one in the past', () => {
    expect(recommendFocus(all, [exam('1', 'p', TODAY)], [], TODAY)).toMatchObject({ reason: 'exam', examDays: 0 });
    expect(recommendFocus(all, [exam('1', 'p', '2026-12-01')], [ses('c', NOW - 5000)], TODAY)?.reason).toBe('recent');
  });

  it('ignores sample exams', () => {
    expect(recommendFocus(all, [exam('1', 'p', '2026-12-06', true)], [ses('m', NOW - 5000)], TODAY)?.subject.id).toBe('m');
  });

  it('falls back to the most recently studied subject when no exam is close', () => {
    const pick = recommendFocus(all, [exam('1', 'p', '2027-03-01')], [ses('c', NOW - 3 * 86_400_000), ses('m', NOW - 86_400_000)], TODAY);
    expect(pick).toMatchObject({ reason: 'recent' });
    expect(pick?.subject.id).toBe('m');
  });

  it('ignores sample sessions when working out what was studied last', () => {
    expect(recommendFocus(all, [], [ses('c', NOW - 5000), ses('m', NOW - 1000, true)], TODAY)?.subject.id).toBe('c');
  });

  it('uses a far-off exam when nothing has been studied yet, then the remembered or first subject', () => {
    expect(recommendFocus(all, [exam('1', 'm', '2027-03-01')], [], TODAY)).toMatchObject({ reason: 'exam' });
    expect(recommendFocus(all, [], [], TODAY, 'c')).toMatchObject({ reason: 'first' });
    expect(recommendFocus(all, [], [], TODAY, 'c')?.subject.id).toBe('c');
    expect(recommendFocus(all, [], [], TODAY, 'gone')?.subject.id).toBe('p');
  });
});

describe('focusChoices', () => {
  it('lists subjects with exams first (nearest first), then by how recently they were studied', () => {
    const list = focusChoices(all, [exam('1', 'c', '2026-12-30')], [ses('m', NOW), ses('p', NOW - 86_400_000)], TODAY);
    expect(list.map((x) => x.subject.id)).toEqual(['c', 'm', 'p']);
    expect(list[0].examDays).toBe(26);
  });

  it('leaves out sample subjects', () => {
    expect(focusChoices([physics, subj('d', 'Sample', true)], [], [], TODAY)).toHaveLength(1);
  });
});

describe('wording', () => {
  it('phrases exam countdowns plainly', () => {
    expect(examPhrase(0)).toBe('Exam today');
    expect(examPhrase(1)).toBe('Exam tomorrow');
    expect(examPhrase(5)).toBe('Exam in 5 days');
  });

  it('explains the recommendation without pressure', () => {
    expect(focusReason({ subject: physics, reason: 'exam', examDays: 3 }, NOW)).toBe('Exam in 3 days');
    expect(focusReason({ subject: physics, reason: 'recent', lastAt: NOW - 10 * 60_000 }, NOW)).toBe('You were just on this');
    expect(focusReason({ subject: physics, reason: 'recent', lastAt: NOW - 3 * 3_600_000 }, NOW)).toBe('Studied earlier today');
    expect(focusReason({ subject: physics, reason: 'recent', lastAt: NOW - 3 * 86_400_000 }, NOW)).toBe('Picking up where you left off');
    expect(focusReason({ subject: physics, reason: 'first' }, NOW)).toBe('A good place to start');
  });

  it('gives a kind nudge for tomorrow and never mentions missing anything', () => {
    const lines = [
      tomorrowNudge({ streakDays: 0, cellsToday: 0, examDays: null }),
      tomorrowNudge({ streakDays: 1, cellsToday: 2, examDays: null }),
      tomorrowNudge({ streakDays: 5, cellsToday: 2, examDays: null }),
      tomorrowNudge({ streakDays: 5, cellsToday: 2, examDays: 3, examSubject: 'Physics' }),
      tomorrowNudge({ streakDays: 5, cellsToday: 2, examDays: 40, examSubject: 'Physics' }),
    ];
    expect(lines[2]).toMatch(/5 days in a row/);
    expect(lines[3]).toMatch(/Physics is in 3 days/);
    expect(lines[4]).toMatch(/5 days in a row/); // a far-off exam isn't worth mentioning
    for (const l of lines) expect(l).not.toMatch(/miss|lose|lost|break your|don.t/i);
  });
});
