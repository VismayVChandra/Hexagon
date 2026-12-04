import type { Exam, StudySession, Subject } from '../types';
import { daysBetween } from './time';

/** An exam this close (in days) is what to study for now; further off, what you studied last is a better nudge. */
export const EXAM_FOCUS_DAYS = 21;

export type FocusReason = 'exam' | 'recent' | 'first';

export interface FocusPick {
  subject: Subject;
  reason: FocusReason;
  /** Days until the exam, when the reason is an exam. */
  examDays?: number;
  /** When it was last studied, when the reason is "recent". */
  lastAt?: number;
}

const mineOf = (subjects: Subject[]) => subjects.filter((s) => !s.demo);

/** The most recent real session for each subject (start time). */
function lastStudied(sessions: StudySession[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of sessions) if (!s.demo && (out.get(s.subjectId) ?? 0) < s.startedAt) out.set(s.subjectId, s.startedAt);
  return out;
}

/** The nearest upcoming exam (today or later) for each subject. */
function nearestExams(exams: Exam[], today: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of exams) {
    if (e.demo || e.date < today) continue;
    const n = daysBetween(today, e.date);
    if (n < (out.get(e.subjectId) ?? Infinity)) out.set(e.subjectId, n);
  }
  return out;
}

/**
 * What to study now. The subject with the nearest exam if it's within three weeks; otherwise the one studied most recently; otherwise (nothing
 * studied yet) the nearest exam of any distance, and then simply the first subject. Returns null when there are no subjects of the student's own.
 */
export function recommendFocus(subjects: Subject[], exams: Exam[], sessions: StudySession[], today: string, lastSubjectId?: string): FocusPick | null {
  const mine = mineOf(subjects);
  if (mine.length === 0) return null;
  const nearest = nearestExams(exams, today);
  const last = lastStudied(sessions);

  const byExam = mine.filter((s) => nearest.has(s.id)).sort((a, b) => (nearest.get(a.id) as number) - (nearest.get(b.id) as number) || a.name.localeCompare(b.name));
  const soon = byExam[0];
  if (soon && (nearest.get(soon.id) as number) <= EXAM_FOCUS_DAYS) return { subject: soon, reason: 'exam', examDays: nearest.get(soon.id) };

  const recent = [...mine].filter((s) => last.has(s.id)).sort((a, b) => (last.get(b.id) as number) - (last.get(a.id) as number))[0];
  if (recent) return { subject: recent, reason: 'recent', lastAt: last.get(recent.id) };

  if (soon) return { subject: soon, reason: 'exam', examDays: nearest.get(soon.id) };
  const remembered = mine.find((s) => s.id === lastSubjectId);
  return { subject: remembered ?? mine[0], reason: 'first' };
}

/** Every subject in the order to offer them when the student wants something else: nearest exam first, then most recently studied, then the rest. */
export function focusChoices(subjects: Subject[], exams: Exam[], sessions: StudySession[], today: string): { subject: Subject; examDays?: number }[] {
  const mine = mineOf(subjects);
  const nearest = nearestExams(exams, today);
  const last = lastStudied(sessions);
  return mine
    .map((subject, i) => ({ subject, examDays: nearest.get(subject.id), at: last.get(subject.id) ?? 0, i }))
    .sort((a, b) => (a.examDays ?? Infinity) - (b.examDays ?? Infinity) || b.at - a.at || a.i - b.i)
    .map(({ subject, examDays }) => ({ subject, examDays }));
}

/** "Exam today", "Exam tomorrow", "Exam in 5 days". */
export function examPhrase(days: number): string {
  return days === 0 ? 'Exam today' : days === 1 ? 'Exam tomorrow' : `Exam in ${days} days`;
}

/** A gentle reminder of why this subject, in a few words. */
export function focusReason(p: FocusPick, now: number): string {
  if (p.reason === 'exam') return examPhrase(p.examDays ?? 0);
  if (p.reason === 'recent' && p.lastAt != null) {
    const hours = (now - p.lastAt) / 3_600_000;
    return hours < 1 ? 'You were just on this' : hours < 24 ? 'Studied earlier today' : 'Picking up where you left off';
  }
  return 'A good place to start';
}

/** A short, kind line for the reward screen about tomorrow. Never about what was missed. */
export function tomorrowNudge(args: { streakDays: number; cellsToday: number; examDays: number | null; examSubject?: string }): string {
  const { streakDays, cellsToday, examDays, examSubject } = args;
  if (examDays != null && examDays <= 14 && examSubject) return `${examSubject} ${examDays === 0 ? 'is today' : examDays === 1 ? 'is tomorrow' : `is in ${examDays} days`}. A short session tomorrow keeps it moving.`;
  if (streakDays >= 2) return `That makes ${streakDays} days in a row. Even 10 minutes tomorrow keeps it going.`;
  if (cellsToday >= 1) return 'Nice work. Ten minutes tomorrow is plenty to keep your hive growing.';
  return 'Every minute counts. Come back whenever suits you.';
}
