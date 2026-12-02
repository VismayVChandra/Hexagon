import type { BeePose } from '../components/Bee';

/**
 * What Pip says. Pip, the bee, keeps the student company across the app: a short line for the page they are on and what is true for them right
 * now. This is pure so it can be tested; the component decides when to show it. Lines are short, warm and always tied to something real
 * (their goal, streak, exam or first session), never guilt.
 */
export interface PipContext {
  /** The current path, like "/progress". */
  route: string;
  now: number;
  /** First name, or "". */
  name: string;
  todayMs: number;
  goalMs: number;
  streakDays: number;
  /** Today already counts toward the streak. */
  todayCounted: boolean;
  hasSubjects: boolean;
  /** Finished sessions of their own (sample data excluded). */
  realSessions: number;
  examSoon: { subject: string; days: number } | null;
  signedIn: boolean;
  weekCells: number;
  /** Streak freezes in stock, and whether one covered yesterday. */
  freezes: number;
  savedYesterday: boolean;
  /** Daily quest rewards ready to collect right now. */
  questsToCollect: number;
  /** Picks between equivalent lines, and changes each time Pip is tapped. */
  variant: number;
}

export interface PipLine {
  pose: BeePose;
  text: string;
}

const pick = <T,>(list: T[], v: number): T => list[Math.abs(v) % list.length];
const nameBit = (n: string) => (n ? `, ${n}` : '');

function examLine(e: { subject: string; days: number }): string {
  const when = e.days <= 0 ? 'is today' : e.days === 1 ? 'is tomorrow' : `is in ${e.days} days`;
  return `${e.subject} ${when}. One focused block now helps.`;
}

function greeting(hour: number, name: string, v: number): PipLine {
  if (hour < 5 || hour >= 23) return { pose: 'sleepy', text: `It’s late${nameBit(name)}. One short block, then sleep.` };
  if (hour < 12) return { pose: 'waving', text: pick([`Good morning${nameBit(name)}! Ready for a focused block?`, `Morning${nameBit(name)}. An early block sets the day up nicely.`], v) };
  if (hour < 18) return { pose: 'idle', text: pick([`Hi${nameBit(name)}! What shall we work on?`, `Afternoon${nameBit(name)}. Fancy one 25-minute block?`], v) };
  return { pose: 'idle', text: pick([`Good evening${nameBit(name)}. A calm block before the day ends?`, `Evening${nameBit(name)}! Let’s fill a cell or two.`], v) };
}

/** The page's own line, or null when Pip should stay quiet (during a session, on the reward screen, and so on). */
export function pipSay(c: PipContext): PipLine | null {
  const page = c.route.split('?')[0].split('/')[1] ?? '';
  const hour = new Date(c.now).getHours();
  const minutes = Math.round(c.todayMs / 60_000);
  const goalReached = c.goalMs > 0 && c.todayMs >= c.goalMs;

  switch (page) {
    case '': {
      if (!c.hasSubjects) return { pose: 'waving', text: pick(['Tap the big button. Five minutes fills your first honey cell.', 'Ready when you are: your first honey cell is five minutes away.'], c.variant) };
      if (c.realSessions === 0) return { pose: 'waving', text: pick(['Tap a subject below. Five minutes fills your first honey cell.', 'Your first cell is five minutes away. Tap a subject to start.'], c.variant) };
      if (c.questsToCollect > 0) return { pose: 'cheering', text: `You have ${c.questsToCollect} quest ${c.questsToCollect === 1 ? 'reward' : 'rewards'} waiting. Tap ${c.questsToCollect === 1 ? 'it' : 'them'} on Home to collect the honey.` };
      if (goalReached) return { pose: 'cheering', text: `Daily goal done${nameBit(c.name)}! Anything more is a bonus.` };
      if (c.examSoon && c.examSoon.days <= 7) return { pose: 'focused', text: examLine(c.examSoon) };
      if (c.savedYesterday) return { pose: 'streak', text: `A streak freeze covered yesterday${nameBit(c.name)}. Study today to keep your ${c.streakDays}-day streak.` };
      if (c.streakDays >= 3 && !c.todayCounted) return { pose: 'streak', text: c.freezes > 0 ? `Your ${c.streakDays}-day streak is waiting for today. A freeze has your back, but a short block is better.` : `Your ${c.streakDays}-day streak is waiting for today. 25 minutes keeps it going.` };
      if (minutes > 0) return { pose: 'cheering', text: `${minutes} minute${minutes === 1 ? '' : 's'} so far today. Lovely rhythm${nameBit(c.name)}.` };
      return greeting(hour, c.name, c.variant);
    }
    case 'study':
      return c.realSessions === 0
        ? { pose: 'waving', text: 'Pick a subject and press Start. Your first session is only five minutes.' }
        : { pose: 'idle', text: pick(['What are we working on?', 'Pick the timer that suits you. Pomodoro, countdown or stopwatch.'], c.variant) };
    case 'progress':
      return c.realSessions === 0
        ? { pose: 'idle', text: 'Your charts fill in after your first session. I’ll be here.' }
        : { pose: 'cheering', text: c.weekCells > 0 ? `${c.weekCells} honey cell${c.weekCells === 1 ? '' : 's'} this week. Look at that hive grow.` : 'A fresh week. Your first session will start the chart.' };
    case 'friends':
      return c.signedIn
        ? { pose: 'waving', text: pick(['Studying is better together. Share your code with a classmate.', 'Send a friend a cheer today. It takes one tap.'], c.variant) }
        : { pose: 'idle', text: 'Sign in and I’ll show your friend code, so classmates can find you.' };
    case 'exams':
      return c.examSoon ? { pose: 'focused', text: examLine(c.examSoon) } : { pose: 'idle', text: 'Add an exam date and I’ll count down with you.' };
    case 'garage':
      return { pose: 'waving', text: pick(['Every car here is built by studying. Pick one to start.', 'Study to build a car. The harder cars take longer, and they’re worth it.'], c.variant) };
    case 'league':
      return { pose: 'streak', text: pick(['Honey you fill from Monday decides your league. New week, new climb.', 'Race the champion at the top of this page, then fill more cells.'], c.variant) };
    case 'car':
      return { pose: 'cheering', text: 'Like it? You can build this car by studying. Tap build.' };
    case 'settings':
      return { pose: 'idle', text: 'Make Hexagon yours. You can turn me off here too, but I’ll miss you.' };
    default:
      return null;
  }
}

/** Pages where Pip is not shown at all: they need full attention or have their own mascot. */
export const PIP_HIDDEN_ON = ['session', 'done', 'welcome', 'back', 'admin', 'race', 'duel', 'shop'];

export const pipHiddenOn = (route: string) => PIP_HIDDEN_ON.includes(route.split('?')[0].split('/')[1] ?? '');

/** What the timer looks like at one moment, for spotting when something worth cheering has just happened. */
export interface SessionMoment {
  /** Focus time so far in this session (breaks excluded). */
  studiedMs: number;
  phase: 'focus' | 'break' | 'done';
  /** Pomodoro block number, else 1. */
  block: number;
  /** 0 to 1 through a countdown or Pomodoro phase, null for a stopwatch. */
  progress: number | null;
  phaseLengthMs: number | null;
  phaseRemainingMs: number | null;
  /** Everything studied today, this session included. */
  todayMs: number;
}

const CELL = 5 * 60_000;
const GOLDEN = 25 * 60_000;

/**
 * Pip inside the timer: a short cheer at the moments that matter, found by comparing the previous moment with this one. It says
 * nothing in between, so the screen stays calm. Returns null when nothing has just happened.
 */
export function sessionPip(prev: SessionMoment | null, cur: SessionMoment, name: string, goalMs: number): PipLine | null {
  const who = name ? `, ${name}` : '';
  // First look at this session: a send-off.
  if (!prev) return cur.studiedMs < 10_000 && cur.phase === 'focus' ? { pose: 'waving', text: `Let’s go${who}. Phone face down, one thing at a time.` } : null;

  if (cur.phase === 'done' && prev.phase !== 'done') return { pose: 'celebrating', text: `Time’s up${who}. That was real focus.` };
  if (cur.phase === 'break' && prev.phase !== 'break') return { pose: 'cheering', text: 'Break time! Stretch, sip some water, rest your eyes.' };
  if (cur.phase === 'focus' && prev.phase === 'break') return { pose: 'focused', text: cur.block > 1 ? `Back to it. Block ${cur.block}.` : 'Back to it.' };
  if (cur.phase !== 'focus') return null;

  if (prev.studiedMs < GOLDEN && cur.studiedMs >= GOLDEN) return { pose: 'celebrating', text: 'Golden cell! 25 focused minutes in one go.' };
  if (goalMs > 0 && prev.todayMs < goalMs && cur.todayMs >= goalMs) return { pose: 'celebrating', text: `Daily goal reached${who}! Anything more is a bonus.` };

  const cellsBefore = Math.floor(prev.studiedMs / CELL);
  const cellsNow = Math.floor(cur.studiedMs / CELL);
  if (cellsNow > cellsBefore) {
    if (cellsNow === 1) return { pose: 'cheering', text: 'Your first honey cell! Five minutes of real focus.' };
    if (cellsNow % 6 === 0) return { pose: 'streak', text: `${cellsNow} cells, ${cellsNow * 5} minutes. You’re on a roll.` };
  }

  const len = cur.phaseLengthMs;
  if (cur.progress != null && prev.progress != null && len && len >= 20 * 60_000 && prev.progress < 0.5 && cur.progress >= 0.5) return { pose: 'idle', text: 'Halfway there. Keep going.' };
  const left = cur.phaseRemainingMs;
  const leftBefore = prev.phaseRemainingMs;
  if (left != null && leftBefore != null && len && len >= 15 * 60_000) {
    if (leftBefore > 5 * 60_000 && left <= 5 * 60_000) return { pose: 'focused', text: 'Five minutes left. Finish strong.' };
    if (leftBefore > 60_000 && left <= 60_000) return { pose: 'cheering', text: 'One minute. Nearly there!' };
  }
  return null;
}
