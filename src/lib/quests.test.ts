import { describe, expect, it } from 'vitest';
import { CHEST_ID, CHEST_REWARD, LEAGUE_REWARD, POOL, SHOWN_QUESTS, claimKey, claimReward, isClaimKey, isLeagueKey, leagueKey, prioritizeQuests, questBoard, questProgress, questsForDay, questById, type QuestContext } from './quests';
import type { StudySession } from '../types';

const MIN = 60_000;
const DAY = '2026-12-02';
const at = (hour: number, day = DAY) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime();

function session(minutes: number, extra: Partial<StudySession> = {}, hour = 15): StudySession {
  return { id: `${minutes}-${hour}-${JSON.stringify(extra)}`, subjectId: 'phy', topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt: at(hour), endedAt: at(hour) + minutes * MIN, studiedMs: minutes * MIN, breakMs: 0, friendIds: [], ...extra } as StudySession;
}
const ctx = (patch: Partial<QuestContext> = {}): QuestContext => ({ sessions: [], subjectCount: 3, examSubjectIds: ['phy'], dailyGoalMin: 90, ...patch });

describe('picking the day’s quests', () => {
  it('gives three different quests, the first about honey cells', () => {
    const q = questsForDay(DAY, ctx());
    expect(q).toHaveLength(3);
    expect(new Set(q.map((x) => x.id)).size).toBe(3);
    expect(q[0].kind).toBe('cells');
    expect(q.slice(1).every((x) => x.kind !== 'cells')).toBe(true);
  });

  it('sizes the cells quest to the student’s own daily goal', () => {
    expect(questsForDay(DAY, ctx({ dailyGoalMin: 30 }))[0].id).toBe('cells-3');
    expect(questsForDay(DAY, ctx({ dailyGoalMin: 90 }))[0].id).toBe('cells-6');
    expect(questsForDay(DAY, ctx({ dailyGoalMin: 240 }))[0].id).toBe('cells-12');
  });

  it('is the same all day and for everyone with the same situation, and changes from day to day', () => {
    expect(questsForDay(DAY, ctx()).map((x) => x.id)).toEqual(questsForDay(DAY, ctx()).map((x) => x.id));
    const week = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map((d) => questsForDay(d, ctx()).slice(1).map((x) => x.id).join());
    expect(new Set(week).size).toBeGreaterThan(2);
  });

  it('only offers what the student can do: two subjects needs two, an exam quest needs an exam', () => {
    for (let i = 0; i < 28; i++) {
      const d = `2026-11-${String(i + 1).padStart(2, '0')}`;
      const ids = questsForDay(d, ctx({ subjectCount: 1, examSubjectIds: [] })).map((x) => x.id);
      expect(ids).not.toContain('subjects-2');
      expect(ids).not.toContain('exam');
    }
  });
});

describe('progress', () => {
  it('counts honey cells from timed sessions today only', () => {
    const q = questById('cells-6')!;
    const c = ctx({ sessions: [session(20), session(12, {}, 18), { ...session(60), startedAt: at(10, '2026-12-01') }] });
    expect(questProgress(q, DAY, c)).toEqual({ value: 6, target: 6, done: true }); // 32 minutes = 6 cells; yesterday's hour doesn't count
  });

  it('leaves out hand-logged and sample sessions', () => {
    const q = questById('cells-3')!;
    expect(questProgress(q, DAY, ctx({ sessions: [session(60, { manual: true }), session(60, { demo: true })] })).value).toBe(0);
  });

  it('long block needs one session of 25 minutes', () => {
    const q = questById('long')!;
    expect(questProgress(q, DAY, ctx({ sessions: [session(15), session(14, {}, 18)] })).done).toBe(false);
    expect(questProgress(q, DAY, ctx({ sessions: [session(26)] })).done).toBe(true);
  });

  it('two subjects need five minutes each', () => {
    const q = questById('subjects-2')!;
    expect(questProgress(q, DAY, ctx({ sessions: [session(20), session(3, { subjectId: 'chem' }, 17)] })).value).toBe(1);
    expect(questProgress(q, DAY, ctx({ sessions: [session(20), session(6, { subjectId: 'chem' }, 17)] })).done).toBe(true);
  });

  it('before noon, an exam subject, a focus rating and a car build', () => {
    expect(questProgress(questById('morning')!, DAY, ctx({ sessions: [session(10, {}, 8)] })).done).toBe(true);
    expect(questProgress(questById('morning')!, DAY, ctx({ sessions: [session(10, {}, 13)] })).done).toBe(false);
    expect(questProgress(questById('exam')!, DAY, ctx({ sessions: [session(15)] })).done).toBe(true);
    expect(questProgress(questById('exam')!, DAY, ctx({ sessions: [session(15, { subjectId: 'chem' })] })).done).toBe(false);
    expect(questProgress(questById('focus')!, DAY, ctx({ sessions: [session(5, { focus: 4 })] })).done).toBe(true);
    expect(questProgress(questById('car-15')!, DAY, ctx({ sessions: [session(10, { scene: 'car' }), session(6, { scene: 'car' }, 19)] })).done).toBe(true);
    expect(questProgress(questById('car-15')!, DAY, ctx({ sessions: [session(30, { scene: 'honeycomb' })] })).value).toBe(0);
  });

  it('never shows more than the target', () => {
    expect(questProgress(questById('cells-3')!, DAY, ctx({ sessions: [session(240)] })).value).toBe(3);
  });
});

describe('the board and the rewards', () => {
  const board = (sessions: StudySession[], claimed: string[] = []) => questBoard(DAY, ctx({ sessions, dailyGoalMin: 30 }), claimed);

  it('starts with nothing to collect', () => {
    const b = board([]);
    expect(b.doneCount).toBe(0);
    expect(b.claimableCount).toBe(0);
    expect(b.chestClaimable).toBe(false);
  });

  it('lets a finished quest be collected once', () => {
    const b = board([session(20)]);
    expect(b.rows[0].claimable).toBe(true);
    const id = b.rows[0].quest.id;
    expect(board([session(20)], [claimKey(DAY, id)]).rows[0]).toMatchObject({ claimed: true, claimable: false });
  });

  it('offers the bonus once all three are finished', () => {
    // A very long day finishes anything the pool can pick.
    const day = [session(130, { scene: 'car', focus: 5 }, 8), session(30, { subjectId: 'chem' }, 20)];
    const b = board(day);
    expect(b.allDone).toBe(true);
    expect(b.chestClaimable).toBe(true);
    expect(b.claimableCount).toBe(4); // three quests and the bonus
    const claimed = [...b.rows.map((r) => claimKey(DAY, r.quest.id)), claimKey(DAY, CHEST_ID)];
    expect(board(day, claimed).claimableCount).toBe(0);
  });
});

describe('claimed rewards', () => {
  it('are worth what their quest pays, and the bonus is worth the bonus', () => {
    expect(claimReward(claimKey(DAY, 'cells-6'))).toBe(10);
    expect(claimReward(claimKey(DAY, CHEST_ID))).toBe(CHEST_REWARD);
    expect(claimReward('2026-12-02:made-up')).toBe(0);
  });

  it('are recognised only when they look right and name a real quest', () => {
    expect(isClaimKey(claimKey(DAY, 'long'))).toBe(true);
    expect(isClaimKey(claimKey(DAY, CHEST_ID))).toBe(true);
    expect(isClaimKey('2026-12-02:nope')).toBe(false);
    expect(isClaimKey('yesterday:long')).toBe(false);
    expect(POOL.every((q) => q.reward > 0 && q.target > 0)).toBe(true);
  });
});

describe('the class league reward', () => {
  it('is remembered by week, and is worth its fixed amount', () => {
    expect(leagueKey('2026-11-30')).toBe('league:2026-11-30');
    expect(isLeagueKey('league:2026-11-30')).toBe(true);
    expect(isClaimKey('league:2026-11-30')).toBe(true);
    expect(claimReward('league:2026-11-30')).toBe(LEAGUE_REWARD);
  });

  it('refuses keys that are not a week', () => {
    for (const k of ['league:', 'league:soon', 'league:2026-11-30:x', 'leagues:2026-11-30', 'league:20261130']) expect(isClaimKey(k)).toBe(false);
  });
});

describe('which quests Home shows first', () => {
  it('puts quests ready to collect first, then ones in progress, then finished ones, keeping the order inside each group', () => {
    const c = ctx({ dailyGoalMin: 90 });
    const day = DAY;
    // 6 cells (30 min) in one go finishes "fill 6 cells" and, being 30 minutes, any 25-minute quest.
    const board = questBoard(day, { ...c, sessions: [session(30)] }, []);
    const ordered = prioritizeQuests(board.rows);
    expect(ordered).toHaveLength(board.rows.length);
    const ranks = ordered.map((r) => (r.claimable ? 0 : r.progress.done ? 2 : 1));
    expect([...ranks].sort()).toEqual(ranks);
    expect(ordered[0].claimable).toBe(true);
  });

  it('moves a collected quest to the back', () => {
    const c = ctx();
    const first = questBoard(DAY, { ...c, sessions: [session(30)] }, []);
    const doneId = first.rows.find((r) => r.progress.done)?.quest.id as string;
    const after = questBoard(DAY, { ...c, sessions: [session(30)] }, [claimKey(DAY, doneId)]);
    const ordered = prioritizeQuests(after.rows);
    const last = ordered[ordered.length - 1];
    expect(last.claimed).toBe(true);
    expect(last.quest.id).toBe(doneId);
  });

  it('shows two quests up front, and leaves one for "more"', () => {
    expect(SHOWN_QUESTS).toBe(2);
    expect(questsForDay(DAY, ctx())).toHaveLength(3);
  });
});
