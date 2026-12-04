import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { startSession, useStore } from '../store/store';
import { haptic, primeAudio, showToast, useNow } from '../hooks/hooks';
import { useOpenSetup, useSetupFor } from '../hooks/quickStart';
import { computeView } from '../lib/timer';
import { daysAway, isOnboarded } from '../lib/onboarding';
import { focusChoices, focusReason, recommendFocus } from '../lib/focus';
import { todayMs } from '../lib/stats';
import { MIN, dayKey, formatClock, formatDuration } from '../lib/time';
import type { Subject } from '../types';
import { Bee, type BeePose } from './Bee';
import { CourseSetupDialog, SubjectTiles } from './Courses';
import { FirstRunHero } from './FirstRunHero';
import { HexRing } from './HexRing';
import { Icon } from './Icon';
import { SubjectDot } from './bits';

/** Gentle first, then returning: how many days away before Home greets someone with a way back in rather than the usual hero. */
export const AWAY_DAYS = 2;
/** The short session offered to someone coming back. */
export const EASE_IN_MIN = 10;

/** The subject picked by hand stays picked while the app is open, even though Home re-mounts underneath the setup sheet. */
let pickedByHand: string | null = null;

/** "Exam in 5d", for the subject chips. */
const shortExam = (days: number) => (days === 0 ? 'Exam today' : days === 1 ? 'Exam tomorrow' : `Exam in ${days}d`);

/**
 * The first thing on Home: one clear thing to do. It changes with where the student is:
 * brand new (fill the first honey cell), a session already running (go back to it), away for a few days (a warm, short way back in),
 * or the usual (the subject to study now, one tap from starting).
 */
export function TodaysFocus() {
  const { data } = useStore();
  const active = data.active;
  const now = useNow(true, active ? 1000 : 30_000);
  // Once a session has actually started, the hand-picked subject has done its job: next time Home recommends afresh.
  const hasActive = !!active;
  useEffect(() => {
    if (hasActive) pickedByHand = null;
  }, [hasActive]);
  if (!isOnboarded(data)) return <FirstRunHero />;
  if (active) return <ReturnToSession now={now} />;
  return <ChooseFocus now={now} />;
}

/** A session is already running: show it, and one way back into it. No second Start button. */
function ReturnToSession({ now }: { now: number }) {
  const { data } = useStore();
  const active = data.active;
  if (!active) return null;
  const v = computeView(active, now);
  const subject = data.subjects.find((s) => s.id === active.subjectId);
  const label = v.done ? 'Time’s up' : v.phase === 'break' ? 'On a break' : v.running ? 'Studying now' : 'Paused';
  return (
    <section className="card focus-hero is-live" aria-labelledby="focus-h">
      <p className="eyebrow">Session in progress</p>
      <h2 id="focus-h" className="focus-subject">
        <SubjectDot subject={subject} size={14} /> {subject?.name ?? 'Your session'}
      </h2>
      <p className="focus-clock num" aria-label={`${label}: ${formatClock(v.displayMs)}`}>
        {formatClock(v.displayMs)}
      </p>
      <p className="muted small">{label}</p>
      <Link to="/session" className="btn btn-primary btn-lg btn-block">
        <Icon name="clock" size={20} /> Return to session
      </Link>
    </section>
  );
}

/** Nothing running. Recommend a subject, let the student swap it, and start. */
function ChooseFocus({ now }: { now: number }) {
  const { data } = useStore();
  const navigate = useNavigate();
  const openSetup = useOpenSetup();
  const setupOf = useSetupFor();
  const [chosenId, setChosenIdState] = useState<string | null>(pickedByHand);
  const setChosenId = (id: string) => {
    pickedByHand = id;
    setChosenIdState(id);
  };
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(false);

  const today = dayKey(now);
  const { subjects, exams, sessions, settings } = data;
  const pick = useMemo(() => recommendFocus(subjects, exams, sessions, today, settings.lastSubjectId), [subjects, exams, sessions, today, settings.lastSubjectId]);
  const choices = useMemo(() => focusChoices(subjects, exams, sessions, today), [subjects, exams, sessions, today]);

  // No subjects of their own yet: the existing "add your subjects" card is the clear next step.
  if (!pick) return <SubjectTiles today={today} />;

  const chosen = chosenId ? choices.find((c) => c.subject.id === chosenId) : undefined;
  const subject: Subject = chosen ? chosen.subject : pick.subject;
  const why = chosen ? (chosen.examDays != null && chosen.examDays <= 21 ? shortExam(chosen.examDays) : 'Your choice') : focusReason(pick, now);

  const away = daysAway(data, now);
  const comingBack = away != null && away >= AWAY_DAYS;

  const studied = todayMs(sessions, now);
  const goal = settings.dailyGoalMin * MIN;
  const reached = goal > 0 && studied >= goal;
  const pose: BeePose = reached ? 'cheering' : 'idle';

  /** Straight into a short countdown, the same way the welcome-back screen does. */
  function easeIn() {
    primeAudio();
    haptic('press', settings.haptics);
    const s = setupOf(subject.id);
    const r = startSession({ subjectId: subject.id, topic: '', goal: '', config: { mode: 'countdown', targetMin: EASE_IN_MIN }, scene: s.scene, carId: s.carId, friendIds: [], entry: 'welcome_back' });
    if (r.ok) navigate('/session');
    else showToast(r.error, 'error');
  }

  return (
    <section className={`card focus-hero${comingBack ? ' is-back' : ''}`} aria-labelledby="focus-h">
      <div className="focus-main">
        <div className="focus-copy">
          <p className="eyebrow">{comingBack ? 'Welcome back' : 'Today’s focus'}</p>
          {comingBack ? (
            <>
              <h2 id="focus-h" className="focus-lead">
                Ease back in with a short one
              </h2>
              <p className="muted">Your hive kept warm. Pick up whenever you’re ready.</p>
              <p className="focus-pick">
                <SubjectDot subject={subject} size={12} /> <strong>{subject.name}</strong> <span className="muted small">· {EASE_IN_MIN} minutes</span>
              </p>
            </>
          ) : (
            <>
              <h2 id="focus-h" className="focus-subject">
                <SubjectDot subject={subject} size={14} /> {subject.name}
              </h2>
              <p className="muted small">{why}</p>
              <p className="focus-today">
                <strong className="num">{formatDuration(studied)}</strong> focused today
              </p>
            </>
          )}
        </div>
        {comingBack ? (
          <div className="pip-float focus-pip" aria-hidden="true">
            <Bee pose="waving" size={84} />
          </div>
        ) : (
          <HexRing value={goal > 0 ? studied / goal : 0} pose={pose} size={96} label={`Today: ${formatDuration(studied)} of ${formatDuration(goal)} goal`} />
        )}
      </div>

      {comingBack ? (
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={easeIn} aria-label={`Start ${EASE_IN_MIN} minutes of ${subject.name}`}>
          <Icon name="play" size={20} /> Start {EASE_IN_MIN} minutes
        </button>
      ) : (
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => openSetup(subject)} aria-label={`Start studying ${subject.name}`}>
          <Icon name="play" size={20} /> Start studying
        </button>
      )}

      {(comingBack || choices.length > 1) && (
        <div className="focus-links">
          {choices.length > 1 && (
            <button type="button" className="link-btn" aria-expanded={picking} aria-controls="focus-picker" onClick={() => setPicking((p) => !p)}>
              {picking ? 'Done' : 'Change subject'}
            </button>
          )}
          {comingBack && (
            <button type="button" className="link-btn" onClick={() => openSetup(subject)}>
              Choose a different timer
            </button>
          )}
        </div>
      )}
      {picking && (
        <div id="focus-picker" className="focus-picker" role="group" aria-label="Choose a subject">
          {choices.map(({ subject: s, examDays }) => (
            <button
              key={s.id}
              type="button"
              className={`chip${s.id === subject.id ? ' is-on' : ''}`}
              aria-pressed={s.id === subject.id}
              onClick={() => {
                setChosenId(s.id);
                setPicking(false);
              }}
            >
              <SubjectDot subject={s} size={10} /> {s.name}
              {examDays != null && examDays <= 21 && <span className="muted small"> · {shortExam(examDays)}</span>}
            </button>
          ))}
          <button type="button" className="link-btn" onClick={() => setEditing(true)}>
            Edit subjects and exams
          </button>
        </div>
      )}
      {choices.length === 1 && (
        <div className="focus-links">
          <button type="button" className="link-btn" onClick={() => setEditing(true)}>
            Edit subjects and exams
          </button>
        </div>
      )}
      {editing && <CourseSetupDialog open onClose={() => setEditing(false)} />}
    </section>
  );
}
