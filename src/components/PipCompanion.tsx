import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bee } from './Bee';
import { useCloud } from '../cloud/cloud';
import { useNow } from '../hooks/hooks';
import { weekCells } from '../lib/league';
import { pipHiddenOn, pipSay } from '../lib/pip';
import { currentStreak, todayMs } from '../lib/stats';
import { dayKey, daysBetween, MIN, weekStartKey } from '../lib/time';
import { useStore } from '../store/store';

/** Lines already shown on this visit, so Pip says each page's line once and doesn't repeat itself on every tap through the tabs. */
const shown = new Set<string>();
const BUBBLE_MS = 8000;
const GAP_MS = 20_000;

/**
 * Pip, the bee, is with you on every page: a small bee in the corner who says one short thing about where you are and how you are doing.
 * Tap Pip for another line. It stays quiet during a session, on the reward screen and in the welcome, and it can be turned off in Settings.
 */
export function PipCompanion() {
  const { data } = useStore();
  const cloud = useCloud();
  const loc = useLocation();
  const now = useNow(true, 60_000);
  const [variant, setVariant] = useState(0);
  const [open, setOpen] = useState(false);
  const lastShown = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const route = loc.pathname;
  const hidden = !data.settings.pip || !!data.active || pipHiddenOn(route);

  const today = dayKey(now);
  const real = data.sessions.filter((s) => !s.demo);
  const streak = currentStreak(data.sessions, now);
  const nextExam = [...data.exams].filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const line = hidden
    ? null
    : pipSay({
        route,
        now,
        name: data.settings.displayName.trim(),
        todayMs: todayMs(data.sessions, now),
        goalMs: data.settings.dailyGoalMin * MIN,
        streakDays: streak.days,
        todayCounted: streak.todayDone,
        hasSubjects: data.subjects.some((s) => !s.demo),
        realSessions: real.filter((s) => !s.manual).length,
        examSoon: nextExam ? { subject: data.subjects.find((s) => s.id === nextExam.subjectId)?.name ?? 'Your exam', days: daysBetween(today, nextExam.date) } : null,
        signedIn: cloud.phase === 'signed-in',
        weekCells: weekCells(data.sessions, weekStartKey(today)),
        variant,
      });

  // Say a page's line when you arrive on it: once per page per visit, and never straight after another one.
  useEffect(() => {
    if (hidden || !line) {
      setOpen(false);
      return;
    }
    const key = route.split('/')[1] ?? '';
    if (shown.has(key) || Date.now() - lastShown.current < GAP_MS) return;
    shown.add(key);
    lastShown.current = Date.now();
    setOpen(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), BUBBLE_MS);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, hidden]);

  function tap() {
    if (open) {
      setVariant((v) => v + 1);
    } else {
      setOpen(true);
    }
    lastShown.current = Date.now();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), BUBBLE_MS);
  }

  if (hidden || !line) return null;

  return (
    <aside className="pip-companion" aria-label="Pip, your study companion">
      {open && (
        <div className="pip-say pop-in" role="status">
          <p>{line.text}</p>
          <button type="button" className="pip-close" aria-label="Close Pip’s note" onClick={() => setOpen(false)}>
            ×
          </button>
        </div>
      )}
      <button type="button" className="pip-btn" aria-label={open ? 'Hear something else from Pip' : 'Talk to Pip'} onClick={tap}>
        <span className="pip-float">
          <Bee pose={line.pose} size={54} />
        </span>
      </button>
    </aside>
  );
}
