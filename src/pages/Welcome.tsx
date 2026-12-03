import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { addSubject, getState, saveExam, startSession, updateSettings, useStore } from '../store/store';
import { showToast } from '../hooks/hooks';
import { analytics } from '../cloud/analytics';
import { useCloud } from '../cloud/cloud';
import { cloudConfigured } from '../cloud/config';
import { CARS } from '../data/cars';
import { SUBJECT_COLORS } from '../data/seed';
import { Bee, type BeePose } from '../components/Bee';
import { CarPhoto } from '../components/CarPhoto';
import { CloudSignIn } from '../components/CloudSignIn';
import { HiveMini } from '../components/HiveMini';
import { HoldCell } from '../components/HoldCell';
import { Icon } from '../components/Icon';
import { FIRST_SESSION_MIN } from '../lib/setup';
import { PRESET_SUBJECTS, addCustomName, quickStartSubjects, stepGoal, suggestDailyMin, toggleName } from '../lib/onboarding';
import { dayKey, daysBetween, formatDuration, isValidDayKey, MIN } from '../lib/time';
import type { SetupMemory } from '../types';

const STEPS = 5; // name, subjects, pace, first cell, sign in

/** Cars offered as a first build: the quick Starter tier. */
const STARTERS = CARS.filter((c) => c.tier === 1).slice(0, 4);

/**
 * The welcome. It is not a gate in front of the app: people look around first, and this appears the first time they try to use something.
 * Pip reacts to every answer. Three quick questions (everything can be skipped), a moment to fill a first honey cell by holding it and pick a
 * first car, then a last card to sign in. Answers are saved before that card, so nothing is lost if someone leaves for Google and comes back.
 */
export default function Welcome() {
  const { data } = useStore();
  const cloud = useCloud();
  const navigate = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from;
  /** Came from "Start my first 5 minutes" on Home: two quick questions, then the timer starts. */
  const quick = !!(loc.state as { quick?: boolean } | null)?.quick;
  const total = quick ? 2 : STEPS;
  const [step, setStep] = useState(1);
  const [name, setName] = useState(data.settings.displayName);
  const [picked, setPicked] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');
  const [customError, setCustomError] = useState<string>();
  const [examSubject, setExamSubject] = useState('');
  const [examDate, setExamDate] = useState('');
  const [goal, setGoal] = useState(data.settings.dailyGoalMin);
  const [filled, setFilled] = useState(false);
  const [carPick, setCarPick] = useState<string>();
  const goalTouched = useRef(false);
  const committed = useRef(false);

  // Someone reached the welcome: one more step on the way from "opened" to "started".
  useEffect(() => {
    analytics.track('welcome_shown');
  }, []);

  const today = dayKey(Date.now());
  const examValid = isValidDayKey(examDate) && examDate >= today;
  const examDays = examValid ? daysBetween(today, examDate) : null;
  const examFor = picked.includes(examSubject) ? examSubject : (picked[0] ?? '');
  const first = name.trim();
  const choices = [...PRESET_SUBJECTS, ...picked.filter((p) => !PRESET_SUBJECTS.some((x) => x.toLowerCase() === p.toLowerCase()))];
  const signedIn = cloud.phase === 'signed-in';
  const goalCells = Math.round(goal / 5);

  function addOwn() {
    const r = addCustomName(picked, custom);
    if (r.error) {
      setCustomError(r.error);
      return;
    }
    setPicked(r.list);
    setCustom('');
    setCustomError(undefined);
    setAdding(false);
  }

  function onExamDate(v: string) {
    setExamDate(v);
    if (!goalTouched.current && isValidDayKey(v) && v >= today) setGoal(suggestDailyMin(daysBetween(today, v)));
  }

  function changeGoal(dir: 1 | -1) {
    goalTouched.current = true;
    setGoal((g) => stepGoal(g, dir));
  }

  /** What Pip says for the step you are on, reacting to what you have done there. */
  function pipSays(): { pose: BeePose; text: string } {
    if (step === 1) return first ? { pose: 'cheering', text: `Nice to meet you, ${first}!` } : { pose: 'waving', text: 'Hi! I’m Pip. I’ll keep you company.' };
    if (step === 2) {
      if (picked.length === 0) return { pose: 'idle', text: 'Pick what you’re studying. Tap as many as you like.' };
      if (picked.length === 1) return { pose: 'cheering', text: `${picked[0]}. Good start!` };
      if (picked.length >= 6) return { pose: 'cheering', text: `${picked.length} subjects! Start with the ones due soonest.` };
      return { pose: 'cheering', text: `${picked.length} subjects${first ? `, ${first}` : ''}. A busy week ahead!` };
    }
    if (step === 3) {
      if (examDays != null && examDays <= 7) return { pose: 'focused', text: 'That’s close! Let’s make a plan.' };
      if (goal <= 30) return { pose: 'idle', text: 'Small and steady wins.' };
      if (goal <= 120) return { pose: 'cheering', text: 'A solid daily goal. I like it.' };
      return { pose: 'streak', text: 'Ambitious! I believe in you.' };
    }
    if (step === 4) {
      if (!filled) return { pose: 'waving', text: 'Try it: press and hold the hexagon to fill your first honey cell.' };
      if (carPick) return { pose: 'celebrating', text: 'Great pick! A little from every session builds it.' };
      return { pose: 'celebrating', text: `That’s one cell! In the app, ${FIRST_SESSION_MIN} focused minutes fill one for real.` };
    }
    return signedIn ? { pose: 'cheering', text: 'You’re in!' } : { pose: 'idle', text: 'Last thing!' };
  }

  /** Save what they told us. Runs once, before the sign-in card. */
  function commit() {
    if (committed.current) return;
    committed.current = true;
    const ids = new Map<string, string>();
    for (const n of picked) {
      const r = addSubject(n);
      if (r.ok) ids.set(n, r.value.id);
    }
    const subjectId = ids.get(examFor);
    if (subjectId && examValid) saveExam({ subjectId, date: examDate, notes: '', targetHours: 10 });
    // Their first car: each subject starts with a short first session that builds it.
    const lastSetups: Record<string, SetupMemory> = {};
    if (carPick) for (const id of ids.values()) lastSetups[id] = { config: { mode: 'countdown', targetMin: FIRST_SESSION_MIN }, scene: 'car', carId: carPick };
    updateSettings({ onboarded: true, displayName: first.slice(0, 30), dailyGoalMin: goal, ...(carPick ? { lastSetups } : {}) });
    analytics.track('welcome_done');
    analytics.setName(first);
    // Make the first tap on Home land on the first subject.
    const firstId = [...ids.values()][0];
    if (firstId && getState().data.settings.lastSubjectId == null) updateSettings({ lastSubjectId: firstId });
  }

  /** The quick start: save the name and subject, and begin a five-minute session straight away. Sign-in and the rest can wait. */
  function quickStart() {
    if (committed.current) return;
    committed.current = true;
    const ids: string[] = [];
    for (const n of quickStartSubjects(picked)) {
      const r = addSubject(n);
      if (r.ok) ids.push(r.value.id);
    }
    updateSettings({ onboarded: true, displayName: first.slice(0, 30), ...(ids[0] ? { lastSubjectId: ids[0] } : {}) });
    analytics.track('welcome_done');
    analytics.setName(first);
    const r = ids[0] ? startSession({ subjectId: ids[0], topic: '', goal: '', config: { mode: 'countdown', targetMin: FIRST_SESSION_MIN }, scene: 'honeycomb', friendIds: [], entry: 'welcome_quick_start' }) : null;
    navigate(r?.ok ? '/session' : '/', { replace: true });
  }

  function leave() {
    if (picked.length > 0) showToast('Your hive is ready. Tap a subject to start.');
    navigate(from && from !== '/welcome' ? from : '/', { replace: true });
  }

  function toSignIn() {
    commit();
    setStep(STEPS);
  }

  const next = () => (quick && step === 2 ? quickStart() : step >= STEPS - 1 ? toSignIn() : setStep((s) => s + 1));
  const back = () => (step === 1 ? navigate(from && from !== '/welcome' ? from : '/', { replace: true }) : setStep((s) => s - 1));

  const last = step === STEPS;
  const say = pipSays();
  return (
    <div className="ob">
      <div className="ob-top">
        {last ? (
          <span className="ob-top-gap" aria-hidden="true" />
        ) : (
          <button type="button" className="icon-btn" aria-label="Back" onClick={back}>
            <Icon name="chevron" className="flip-x" />
          </button>
        )}
        <div className="ob-steps" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={total} aria-label={`Step ${step} of ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={i < step ? 'on' : ''} />
          ))}
        </div>
        {last ? (
          <span className="ob-top-gap" aria-hidden="true" />
        ) : (
          <button type="button" className="ob-skip" onClick={next}>
            Skip
          </button>
        )}
      </div>

      <div className="ob-pip" aria-live="polite">
        <Bee pose={say.pose} size={step === 1 ? 72 : 60} />
        <p key={say.text} className="ob-bubble pop-in">
          {say.text}
        </p>
      </div>

      {step === 1 && (
        <section className="ob-body" aria-labelledby="ob-h">
          <h1 id="ob-h" className="ob-title">
            What should I call you?
          </h1>
          <div className="field">
            <label htmlFor="ob-name">First name</label>
            <input id="ob-name" autoComplete="given-name" maxLength={30} value={name} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && next()} />
          </div>
          <p className="muted small">Friends you add will see this.</p>
          {cloudConfigured && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                commit();
                setStep(STEPS);
              }}
            >
              I already have an account
            </button>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="ob-body" aria-labelledby="ob-h">
          <h1 id="ob-h" className="ob-title">
            What are you studying{first ? `, ${first}` : ''}?
          </h1>
          <p className="muted">Pick a few. Each becomes a tile you tap to study it.</p>
          <div className="chips" role="group" aria-label="Subjects">
            {choices.map((c) => {
              const on = picked.some((p) => p.toLowerCase() === c.toLowerCase());
              return (
                <button key={c} type="button" aria-pressed={on} className={`chip${on ? ' is-on' : ''}`} onClick={() => setPicked((cur) => toggleName(cur, c))}>
                  {c}
                </button>
              );
            })}
            {!adding && (
              <button type="button" className="chip chip-add" onClick={() => setAdding(true)}>
                <Icon name="plus" size={16} /> Your own
              </button>
            )}
          </div>
          {adding && (
            <div className="field">
              <label htmlFor="ob-own">Your own subject</label>
              <div className="task-add">
                <input id="ob-own" value={custom} maxLength={40} autoComplete="off" autoFocus aria-invalid={!!customError} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addOwn())} />
                <button type="button" className="btn btn-secondary" onClick={addOwn}>
                  Add
                </button>
              </div>
              {customError && (
                <p className="field-error" role="alert">
                  {customError}
                </p>
              )}
            </div>
          )}
          {picked.length > 0 ? (
            <ul className="ob-tiles" aria-label="Your subject tiles">
              {picked.map((p, i) => (
                <li key={p} className="ob-tile pop-in">
                  <span className="ob-tile-hex" style={{ background: SUBJECT_COLORS[i % SUBJECT_COLORS.length] }} aria-hidden="true" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small ob-count" role="status">
              Nothing picked yet. You can add subjects later.
            </p>
          )}
        </section>
      )}

      {step === 3 && (
        <section className="ob-body" aria-labelledby="ob-h">
          <h1 id="ob-h" className="ob-title">
            Pace yourself.
          </h1>
          {picked.length > 0 && (
            <div className="card ob-card">
              <p className="eyebrow">Next exam (optional)</p>
              <div className="chips" role="radiogroup" aria-label="Exam subject">
                {picked.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={examFor === p} className={`chip${examFor === p ? ' is-on' : ''}`} onClick={() => setExamSubject(p)}>
                    {p}
                  </button>
                ))}
              </div>
              <div className="field">
                <label htmlFor="ob-exam">Exam date</label>
                <input id="ob-exam" type="date" min={today} value={examDate} onChange={(e) => onExamDate(e.target.value)} />
              </div>
              {examDays != null && <span className="tag tag-honey ob-tag pop-in">{examDays === 0 ? 'Today' : examDays === 1 ? 'Tomorrow' : `${examDays} days away`}</span>}
            </div>
          )}
          <div className="card ob-card ob-goal">
            <p className="eyebrow ob-goal-label">Daily goal</p>
            <div className="ob-stepper">
              <button type="button" className="ob-round" aria-label="Less time" onClick={() => changeGoal(-1)} disabled={goal <= 15}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M5 12h14" />
                </svg>
              </button>
              <div className="ob-goal-hex" role="status" aria-label={`Daily goal ${formatDuration(goal * MIN)}`}>
                <span className="ob-goal-num num">{formatDuration(goal * MIN)}</span>
                <span className="ob-goal-cells">{goalCells} cells</span>
              </div>
              <button type="button" className="ob-round" aria-label="More time" onClick={() => changeGoal(1)} disabled={goal >= 720}>
                <Icon name="plus" size={22} />
              </button>
            </div>
            <div className="ob-preview">
              <HiveMini filled={Math.max(1, Math.round((goalCells * 25) / 48))} width={150} golden={false} />
              <p className="muted small">That’s how much of the hive you’d fill each day. Every 5 minutes is one cell.</p>
            </div>
            <p className="muted small">{examDays != null && examDays >= 0 && !goalTouched.current ? `Pip suggests ${formatDuration(suggestDailyMin(examDays) * MIN)} with an exam in ${examDays} ${examDays === 1 ? 'day' : 'days'}.` : 'A small, steady goal beats a big one. Change it any time.'}</p>
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="ob-body" aria-labelledby="ob-h">
          <h1 id="ob-h" className="ob-title">
            Fill your first cell.
          </h1>
          <div className="ob-hold">
            <HoldCell haptics={data.settings.haptics} onDone={() => setFilled(true)} />
          </div>
          {filled && picked.length > 0 && (
            <div className="ob-cars pop-in">
              <p className="eyebrow">Pick your first car to build</p>
              <div className="ob-car-row" role="radiogroup" aria-label="First car">
                {STARTERS.map((c) => (
                  <button key={c.id} type="button" role="radio" aria-checked={carPick === c.id} className={`ob-car${carPick === c.id ? ' is-on' : ''}`} onClick={() => setCarPick(c.id)}>
                    <CarPhoto car={c} className="ob-car-img" />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
              <p className="muted small">Studying builds it. Your first session is only {FIRST_SESSION_MIN} minutes.</p>
            </div>
          )}
          {!filled && <p className="muted small">It takes about two seconds. Let go early and it drains, just like losing focus.</p>}
        </section>
      )}

      {step === 5 && (
        <section className="ob-body" aria-labelledby="ob-h">
          <h1 id="ob-h" className="ob-title">
            {signedIn ? 'Your hive is safe.' : 'Keep your hive safe'}
          </h1>
          {signedIn ? (
            <p className="muted">Your progress now follows you to any phone. Find your friend code under Friends to add your classmates.</p>
          ) : cloudConfigured ? (
            <>
              <p className="muted">Sign in to save your progress on any device, add friends and join the weekly league.</p>
              <CloudSignIn />
              <p className="muted small">
                By signing in you agree to the <a href="privacy.html" target="_blank" rel="noreferrer">privacy page</a>.
              </p>
            </>
          ) : (
            <p className="muted">Your hive is saved on this device.</p>
          )}
        </section>
      )}

      <div className="ob-actions">
        {last ? (
          <button type="button" className={`btn btn-lg btn-block ${signedIn ? 'btn-honey' : 'btn-quiet'}`} onClick={leave}>
            {signedIn ? 'Start my hive' : cloudConfigured ? 'Maybe later' : 'Start my hive'}
          </button>
        ) : (
          <button type="button" className="btn btn-lg btn-block btn-primary" onClick={next}>
            {quick && step === 2 ? 'Start my 5 minutes' : 'Continue'}
          </button>
        )}
      </div>
    </div>
  );
}
