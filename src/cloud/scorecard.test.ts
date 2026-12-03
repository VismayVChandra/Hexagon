import { describe, expect, it } from 'vitest';
import { parseAdminStats, scorecard } from './adminStats';

const stats = (overview: Record<string, unknown>, accounts: Record<string, unknown> = {}) => parseAdminStats({ overview, accounts });
const row = (s: ReturnType<typeof stats>, id: string) => scorecard(s).find((r) => r.id === id)!;

describe('the owner scorecard', () => {
  it('lists the fifteen numbers in order', () => {
    expect(scorecard(stats({})).map((r) => r.id)).toEqual(['users', 'visitors', 'dau', 'wau', 'mau', 'd1', 'd7', 'avgmin', 'totalmin', 'first5', 'goal', 'league', 'crashes', 'push', 'cost']);
  });

  it('reports counts straight from the database', () => {
    const s = stats(
      { visitors_total: 1234, visitors_today: 56, visitors_7d: 300, visitors_30d: 900, crashes_total: 4, crashes_7d: 1, push_subscribers: 17 },
      { total: 129, confirmed: 100, named: 90, league_members: 40, league_active: 25 },
    );
    expect(row(s, 'users').value).toBe('129');
    expect(row(s, 'visitors').value).toBe('1,234');
    expect([row(s, 'dau').value, row(s, 'wau').value, row(s, 'mau').value]).toEqual(['56', '300', '900']);
    expect(row(s, 'league').value).toBe('40');
    expect(row(s, 'league').note).toContain('25');
    expect(row(s, 'crashes').value).toBe('4');
    expect(row(s, 'push').value).toBe('17');
  });

  it('works out retention from the cohort, and says so when there is nobody in it yet', () => {
    const s = stats({ d1_cohort: 80, d1_retained: 20, d7_cohort: 0, d7_retained: 0 });
    expect(row(s, 'd1').value).toBe('25%');
    expect(row(s, 'd1').note).toContain('20 of 80');
    expect(row(s, 'd7').value).toBe('—');
    expect(row(s, 'd7').note).toMatch(/not enough data/i);
  });

  it('estimates study time from published honey and marks it as rough', () => {
    const s = stats({ study_minutes_est: 6000, study_accounts: 10, study_account_days: 200 });
    expect(row(s, 'totalmin').value).toBe('~6,000 min');
    expect(row(s, 'totalmin').estimate).toBe(true);
    expect(row(s, 'avgmin').value).toBe('~30 min');
    expect(row(s, 'avgmin').estimate).toBe(true);
    const none = stats({});
    expect(row(none, 'totalmin').value).toBe('—');
    expect(row(none, 'avgmin').value).toBe('—');
  });

  it('uses finished over started for the first-session rate, never above 100%', () => {
    expect(row(stats({ started_studying: 50, finished_session: 20 }), 'first5').value).toBe('40%');
    expect(row(stats({ started_studying: 5, finished_session: 9 }), 'first5').value).toBe('100%');
    expect(row(stats({}), 'first5').value).toBe('—');
  });

  it('is honest about the two it cannot measure', () => {
    const s = stats({});
    expect(row(s, 'goal').value).toBe('—');
    expect(row(s, 'goal').note).toMatch(/not measured/i);
    expect(row(s, 'cost').value).toBe('—');
  });
});
