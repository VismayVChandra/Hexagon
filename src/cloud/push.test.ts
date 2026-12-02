import { describe, expect, it } from 'vitest';
import { keyToBytes, pushState } from './push';
import { GIVE_UP_DAYS, daysBetween, localParts, planReminder, type Subscription } from '../../supabase/functions/send-reminders/logic';
import type { StudySession } from '../types';

const MIN = 60_000;
/** 6:30 pm in India (UTC+5:30, so getTimezoneOffset is -330) on Wednesday 2 Dec 2026. */
const IST_EVENING = Date.parse('2026-12-02T13:00:00Z');

const sub = (patch: Partial<Subscription> = {}): Subscription => ({ endpoint: 'https://push.example/abc', p256dh: 'x', auth: 'y', tz_offset_min: -330, remind_hour: 18, name: 'Ava', streak: 5, freezes: 0, last_study_day: '2026-12-01', last_sent_day: '', ...patch });

describe('the student’s own day and hour', () => {
  it('works from the offset the phone reported', () => {
    expect(localParts(IST_EVENING, -330)).toEqual({ day: '2026-12-02', hour: 18 });
    expect(localParts(IST_EVENING, 300)).toEqual({ day: '2026-12-02', hour: 8 }); // New York in winter
    expect(localParts(Date.parse('2026-12-02T20:00:00Z'), -330)).toEqual({ day: '2026-12-03', hour: 1 });
  });

  it('counts days between two day keys', () => {
    expect(daysBetween('2026-11-30', '2026-12-02')).toBe(2);
    expect(daysBetween('2026-12-02', '2026-12-02')).toBe(0);
  });
});

describe('who gets a reminder', () => {
  it('a student with a streak who hasn’t studied today, at their hour', () => {
    const r = planReminder(sub(), IST_EVENING);
    expect(r?.title).toBe('5-day streak');
    expect(r?.body).toContain('Ava');
    expect(r?.body).toContain('25 minutes keeps it going');
  });

  it('mentions a freeze when one is in stock', () => {
    expect(planReminder(sub({ freezes: 1 }), IST_EVENING)?.body).toMatch(/freeze has your back/);
  });

  it('a one-day gap without a streak gets a friendly nudge about a honey cell', () => {
    expect(planReminder(sub({ streak: 0 }), IST_EVENING)?.body).toMatch(/honey cell/);
  });

  it('gentler wording the longer they have been away', () => {
    const at = (gapDays: number) => planReminder(sub({ last_study_day: `2026-11-${String(30 - (gapDays - 2)).padStart(2, '0')}` }), IST_EVENING)?.title;
    expect(at(2)).toBe('Your hive misses you');
    expect(at(5)).toBe('Whenever you’re ready');
    expect(at(10)).toBe('No pressure');
  });

  it('not before their hour, not far after it, and never late at night', () => {
    expect(planReminder(sub({ remind_hour: 19 }), IST_EVENING)).toBeNull();
    expect(planReminder(sub({ remind_hour: 15 }), IST_EVENING)).toBeNull(); // 18:00 is past the two-hour window
    expect(planReminder(sub({ remind_hour: 17 }), IST_EVENING)).not.toBeNull(); // a late run still sends
    expect(planReminder(sub({ remind_hour: 22 }), Date.parse('2026-12-02T17:00:00Z'))).toBeNull(); // 22:30 local
  });

  it('only one a day', () => {
    expect(planReminder(sub({ last_sent_day: '2026-12-02' }), IST_EVENING)).toBeNull();
    expect(planReminder(sub({ last_sent_day: '2026-12-01' }), IST_EVENING)).not.toBeNull();
  });

  it('nothing for someone who already studied today, or who hasn’t started', () => {
    expect(planReminder(sub({ last_study_day: '2026-12-02' }), IST_EVENING)).toBeNull();
    expect(planReminder(sub({ last_study_day: '' }), IST_EVENING)).toBeNull();
  });

  it('stops after two weeks away', () => {
    expect(GIVE_UP_DAYS).toBe(14);
    expect(planReminder(sub({ last_study_day: '2026-11-18' }), IST_EVENING)).not.toBeNull(); // 14 days
    expect(planReminder(sub({ last_study_day: '2026-11-17' }), IST_EVENING)).toBeNull(); // 15 days
  });

  it('leaves the name out cleanly when there is none', () => {
    expect(planReminder(sub({ name: '' }), IST_EVENING)?.body).not.toContain(',,');
    expect(planReminder(sub({ name: '' }), IST_EVENING)?.body).toContain('waiting for today.');
  });
});

describe('what the app sends the server', () => {
  const s = (daysAgo: number, minutes: number, extra: Partial<StudySession> = {}): StudySession => {
    const t = Date.parse('2026-12-02T10:00:00Z') - daysAgo * 86_400_000;
    return { id: `${daysAgo}-${minutes}`, subjectId: 'a', topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt: t, endedAt: t + minutes * MIN, studiedMs: minutes * MIN, breakMs: 0, friendIds: [], ...extra } as StudySession;
  };
  const now = Date.parse('2026-12-02T12:00:00Z');

  it('has the hour, a trimmed first name, the streak and the last day studied', () => {
    const st = pushState({ enabled: true, hour: 18.4, name: '  Ava  ', sessions: [s(2, 30), s(1, 30)] }, now);
    expect(st.hour).toBe(18);
    expect(st.name).toBe('Ava');
    expect(st.streak).toBe(2);
    expect(st.lastStudyDay).toMatch(/^2026-12-01$/);
  });

  it('ignores sample sessions, hand-logged ones and tiny ones when finding the last day studied', () => {
    const st = pushState({ enabled: true, hour: 18, name: '', sessions: [s(3, 30), s(1, 60, { manual: true }), s(1, 45, { demo: true }), s(0, 0.5)] }, now);
    expect(st.lastStudyDay).toBe('2026-11-29');
  });

  it('keeps the hour in range and the name short', () => {
    expect(pushState({ enabled: true, hour: 40, name: 'x'.repeat(60), sessions: [] }, now)).toMatchObject({ hour: 23, name: 'x'.repeat(30), lastStudyDay: '' });
  });
});

describe('the push key', () => {
  it('turns the base64 key the browser wants into bytes', () => {
    expect(Array.from(keyToBytes('AQID'))).toEqual([1, 2, 3]);
    expect(Array.from(keyToBytes('_-8'))).toEqual([255, 239]); // url-safe characters and missing padding
  });
});
