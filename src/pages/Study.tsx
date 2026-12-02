import { useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { addSubject, startSession, useStore, validateSubjectName } from '../store/store';
import { PRESET_COUNTDOWNS } from '../data/seed';
import { ROOMS, friendPresence } from '../data/friendsSim';
import { useFriendRows } from '../cloud/useFriendRows';
import { haptic, primeAudio, useNow } from '../hooks/hooks';
import { formatDuration, MIN } from '../lib/time';
import type { PomodoroConfig, Scene, TimerMode } from '../types';
import { useSetupFor } from '../hooks/quickStart';
import Home from './Home';
import { CARS, LETTERS, TIERS, brandLetter, buildMs, buildTimeLabel, carById, carsInTier, carsWithLetter, type Tier } from '../data/cars';
import { CarArt } from '../components/CarArt';
import { CarPhoto } from '../components/CarPhoto';
import { Bar, DemoBadge, Field, FriendAvatar, StateBadge, SubjectDot } from '../components/bits';
import { Icon } from '../components/Icon';
import { SoundPicker } from '../components/SessionExtras';
import { AMBIENT_SOUNDS } from '../lib/ambient';

const MODES: { id: TimerMode; label: string; blurb: string }[] = [
  { id: 'stopwatch', label: 'Stopwatch', blurb: 'Count up. Stop when you’re done.' },
  { id: 'countdown', label: 'Countdown', blurb: 'Study for a set time.' },
  { id: 'pomodoro', label: 'Pomodoro', blurb: 'Focus and break cycles.' },
];

function omit(o: Record<string, string>, ...keys: string[]) {
  const c = { ...o };
  for (const k of keys) delete c[k];
  return c;
}

const toNum = (s: string) => (s.trim() === '' ? NaN : Number(s));

/** One-tap timer setups. */
const PRESETS: { id: string; label: string; mode: TimerMode; min?: number; focus?: number; brk?: number }[] = [
  { id: 'open', label: 'Open-ended', mode: 'stopwatch' },
  { id: 'cd25', label: '25 min', mode: 'countdown', min: 25 },
  { id: 'cd45', label: '45 min', mode: 'countdown', min: 45 },
  { id: 'cd90', label: '90 min', mode: 'countdown', min: 90 },
  { id: 'pomo25', label: 'Pomodoro 25 / 5', mode: 'pomodoro', focus: 25, brk: 5 },
  { id: 'pomo50', label: 'Pomodoro 50 / 10', mode: 'pomodoro', focus: 50, brk: 10 },
];

export default function Study() {
  const { data } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const now = useNow(true, 30_000);

  const room = ROOMS.find((r) => r.id === params.get('room')) ?? null;

  const setupOf = useSetupFor();
  const [subjectId, setSubjectId] = useState(() => {
    const wanted = params.get('subject');
    if (wanted && data.subjects.some((s) => s.id === wanted)) return wanted;
    const last = data.settings.lastSubjectId;
    return data.subjects.some((s) => s.id === last) ? (last as string) : (data.subjects[0]?.id ?? '');
  });
  // Each subject remembers how it was last studied, so the sheet opens ready to go.
  const [initial] = useState(() => setupOf(subjectId));
  const [customising, setCustomising] = useState(() => data.subjects.length === 0 || room != null);
  const [topic, setTopic] = useState('');
  const [goal, setGoal] = useState('');
  const [mode, setMode] = useState<TimerMode>(room?.mode ?? initial.config.mode);
  const [countdown, setCountdown] = useState(String(initial.config.targetMin ?? 45));
  const [pomo, setPomo] = useState({
    focus: String(room?.focusMin ?? initial.config.pomodoro?.focusMin ?? data.settings.pomodoro.focusMin),
    brk: String(room?.breakMin ?? initial.config.pomodoro?.breakMin ?? data.settings.pomodoro.breakMin),
    long: String(initial.config.pomodoro?.longBreakMin ?? data.settings.pomodoro.longBreakMin),
    cycles: String(initial.config.pomodoro?.cyclesBeforeLong ?? data.settings.pomodoro.cyclesBeforeLong),
  });
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [tasks, setTasks] = useState<string[]>([]);
  const [taskText, setTaskText] = useState('');
  const collected = new Set(data.garage.map((g) => g.carId));
  const todo = CARS.filter((c) => !collected.has(c.id));
  const allCollected = todo.length === 0;
  // Offer the car you've made the most progress on first, otherwise the cheapest one left.
  const bestIn = (cars: typeof CARS) => [...cars].filter((c) => !collected.has(c.id)).sort((a, b) => (data.builds[b.id] ?? 0) / buildMs(b) - (data.builds[a.id] ?? 0) / buildMs(a) || a.tier - b.tier)[0];
  // Arriving from a car's story (Car of the day): that car is chosen to build, and stays chosen when the subject changes.
  const [linkedCarId] = useState<string | undefined>(() => {
    const c = carById(params.get('car') ?? undefined);
    return c && !collected.has(c.id) ? c.id : undefined;
  });
  const startCarId = linkedCarId ?? (initial.scene === 'car' && initial.carId ? initial.carId : bestIn(CARS)?.id);
  const [carId, setCarId] = useState<string | undefined>(() => linkedCarId ?? startCarId);
  const [tier, setTier] = useState<number>(() => carById(startCarId)?.tier ?? 1);
  const [carView, setCarView] = useState<'tier' | 'az'>('tier');
  const [letter, setLetter] = useState<string>(() => {
    const c = carById(startCarId);
    return c ? brandLetter(c) : (LETTERS[0] ?? 'A');
  });
  // The cars you have built, newest first: the race scene picks two of them.
  const ownedCars = [...data.garage]
    .sort((a, b) => b.at - a.at)
    .map((g) => carById(g.carId))
    .filter((c): c is NonNullable<typeof c> => !!c);
  const canRace = ownedCars.length >= 2;
  const [raceIds, setRaceIds] = useState<[string, string]>(() => initial.raceCars ?? [ownedCars[0]?.id ?? '', ownedCars[1]?.id ?? '']);
  const [scene, setScene] = useState<Scene>(() => (linkedCarId ? 'car' : initial.scene === 'car' && allCollected ? 'honeycomb' : initial.scene === 'race' && !canRace ? 'honeycomb' : initial.scene));
  const [addingSubject, setAddingSubject] = useState(data.subjects.length === 0);
  const [newSubject, setNewSubject] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);

  const { live, rows } = useFriendRows(now);
  const presences = useMemo(() => data.friends.map((f) => ({ f, p: friendPresence(f, now) })), [data.friends, now]);

  if (data.active) return <Navigate to="/session" replace />;

  const locked = room != null;

  /** Switch to a subject and bring back the timer and scene it was last studied with. */
  function pickSubject(id: string) {
    setSubjectId(id);
    setErrors((e) => omit(e, 'subject'));
    if (locked) return;
    const s = setupOf(id);
    setMode(s.config.mode);
    setCountdown(String(s.config.targetMin ?? 45));
    setPomo({
      focus: String(s.config.pomodoro?.focusMin ?? data.settings.pomodoro.focusMin),
      brk: String(s.config.pomodoro?.breakMin ?? data.settings.pomodoro.breakMin),
      long: String(s.config.pomodoro?.longBreakMin ?? data.settings.pomodoro.longBreakMin),
      cycles: String(s.config.pomodoro?.cyclesBeforeLong ?? data.settings.pomodoro.cyclesBeforeLong),
    });
    if (linkedCarId) return; // the car picked from its story stays picked
    setScene(s.scene === 'car' && allCollected ? 'honeycomb' : s.scene === 'race' && !canRace ? 'honeycomb' : s.scene);
    if (s.scene === 'race' && s.raceCars) setRaceIds(s.raceCars);
    const remembered = s.scene === 'car' ? carById(s.carId) : undefined;
    if (remembered) {
      setCarId(remembered.id);
      setTier(remembered.tier);
      setLetter(brandLetter(remembered));
    }
  }

  function createSubject() {
    const err = validateSubjectName(newSubject, data.subjects);
    if (err) {
      setErrors((e) => ({ ...e, newSubject: err }));
      return;
    }
    const r = addSubject(newSubject);
    if (r.ok) {
      setSubjectId(r.value.id);
      setNewSubject('');
      setAddingSubject(false);
      setErrors((e) => omit(e, 'newSubject', 'subject'));
    }
  }

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const errs: Record<string, string> = {};
    if (!subjectId) errs.subject = 'Choose a subject, or add a new one.';
    if (topic.length > 80) errs.topic = 'Keep the topic under 80 characters.';
    if (goal.length > 120) errs.goal = 'Keep the goal under 120 characters.';

    const cd = toNum(countdown);
    if (mode === 'countdown' && !(Number.isInteger(cd) && cd >= 1 && cd <= 600)) errs.countdown = 'Enter whole minutes between 1 and 600.';

    let pomodoro: PomodoroConfig | undefined;
    if (mode === 'pomodoro') {
      const focusMin = toNum(pomo.focus);
      const breakMin = toNum(pomo.brk);
      const longBreakMin = toNum(pomo.long);
      const cyclesBeforeLong = toNum(pomo.cycles);
      const int = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;
      if (!int(focusMin, 1, 180)) errs.focus = 'Focus: 1–180 minutes.';
      if (!int(breakMin, 1, 60)) errs.brk = 'Break: 1–60 minutes.';
      if (!int(longBreakMin, 1, 90)) errs.long = 'Long break: 1–90 minutes.';
      if (!int(cyclesBeforeLong, 1, 10)) errs.cycles = 'Cycles: 1–10.';
      pomodoro = { focusMin, breakMin, longBreakMin, cyclesBeforeLong };
    }

    if (scene === 'car' && !carId) errs.car = 'Choose a car to build.';
    if (scene === 'race' && !(raceIds[0] && raceIds[1] && raceIds[0] !== raceIds[1] && collected.has(raceIds[0]) && collected.has(raceIds[1]))) errs.race = 'Choose two different cars from your garage.';

    setErrors(errs);
    if (Object.keys(errs).length) {
      // Something typed in Customise isn't valid: show it there rather than failing silently on the sheet.
      setCustomising(true);
      requestAnimationFrame(() => (formRef.current?.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
      return;
    }

    primeAudio(); // allows the end-of-block chime to play later
    haptic('press', data.settings.haptics);
    const r = startSession({
      subjectId,
      topic,
      goal,
      config: mode === 'countdown' ? { mode, targetMin: cd } : mode === 'pomodoro' ? { mode, pomodoro } : { mode },
      scene,
      carId: scene === 'car' ? carId : undefined,
      raceCars: scene === 'race' ? raceIds : undefined,
      friendIds: room || live ? [] : friendIds,
      roomId: room?.id,
      tasks,
    });
    if (r.ok) navigate('/session', { replace: true });
    else setErrors({ form: r.error });
  }

  function addTask() {
    const t = taskText.trim().slice(0, 100);
    if (!t) return;
    if (tasks.some((x) => x.toLowerCase() === t.toLowerCase())) {
      setTaskText('');
      return;
    }
    if (tasks.length >= 12) return;
    setTasks([...tasks, t]);
    setTaskText('');
  }

  function applyPreset(p: (typeof PRESETS)[number]) {
    setMode(p.mode);
    if (p.mode === 'countdown' && p.min) setCountdown(String(p.min));
    if (p.mode === 'pomodoro' && p.focus && p.brk) setPomo((cur) => ({ ...cur, focus: String(p.focus), brk: String(p.brk) }));
    setErrors((e) => omit(e, 'countdown', 'focus', 'brk'));
  }

  const presetOn = (p: (typeof PRESETS)[number]) =>
    mode === p.mode && (p.mode === 'stopwatch' || (p.mode === 'countdown' && countdown === String(p.min)) || (p.mode === 'pomodoro' && pomo.focus === String(p.focus) && pomo.brk === String(p.brk)));

  const toggleFriend = (id: string) => setFriendIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const roomMates = room ? rows.filter((r) => r.state === 'studying' && r.roomId === room.id) : [];

  const chosen = data.subjects.find((s) => s.id === subjectId);

  /** Two selects for the race scene: which garage cars take part. */
  const racePicker = (idSuffix: string) => (
    <div className="qs-race">
      {([0, 1] as const).map((i) => {
        const other = raceIds[1 - i];
        return (
          <div className="field" key={i}>
            <label htmlFor={`race-${idSuffix}-${i}`}>
              <span className="race-dot" style={{ background: i === 0 ? '#ffd34d' : '#58c4aa' }} /> Car {i + 1}
            </label>
            <select
              id={`race-${idSuffix}-${i}`}
              value={raceIds[i]}
              onChange={(e) => setRaceIds(i === 0 ? [e.target.value, raceIds[1]] : [raceIds[0], e.target.value])}
            >
              {ownedCars
                .filter((c) => c.id !== other)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
        );
      })}
    </div>
  );
  const raceSegment = (
    <button type="button" role="radio" aria-checked={scene === 'race'} disabled={!canRace} className={`segment${scene === 'race' ? ' is-on' : ''}`}
      onClick={() => {
        setScene('race');
        if (!(raceIds[0] !== raceIds[1] && collected.has(raceIds[0]) && collected.has(raceIds[1]))) setRaceIds([ownedCars[0].id, ownedCars[1].id]);
      }}
    >
      <span>Race</span>
      <small>{canRace ? 'Two of your cars' : 'Earn 2 cars first'}</small>
    </button>
  );

  if (!customising) {
    const car = scene === 'car' ? carById(carId) : undefined;
    const carProgress = car ? Math.min(1, (data.builds[car.id] ?? 0) / buildMs(car)) : 0;
    const cdNum = toNum(countdown);
    const cdChoices = !Number.isInteger(cdNum) || PRESET_COUNTDOWNS.includes(cdNum) ? PRESET_COUNTDOWNS : [...PRESET_COUNTDOWNS, cdNum].sort((a, b) => a - b);
    const pomoChoices = PRESETS.filter((p) => p.mode === 'pomodoro');
    const customPomo = mode === 'pomodoro' && !pomoChoices.some(presetOn) ? `${pomo.focus} / ${pomo.brk}` : null;
    const openMore = (jumpTo?: string) => {
      setCustomising(true);
      if (jumpTo) setTimeout(() => document.getElementById(jumpTo)?.scrollIntoView({ block: 'start' }), 60);
    };
    return (
      <>
        <div className="qs-behind" aria-hidden="true" inert>
          <Home />
        </div>
        <div className="qs-scrim" onClick={() => navigate('/')} />
        <section
          className="qs-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qs-h"
          onKeyDown={(e) => {
            if (e.key === 'Escape') navigate('/');
          }}
        >
          <div className="qs-grabber" aria-hidden="true" />
          <div className="qs-head">
            <h1 id="qs-h" className="t-title">
              Set up your session
            </h1>
            <button type="button" className="icon-btn" aria-label="Close" onClick={() => navigate('/')}>
              <Icon name="x" />
            </button>
          </div>
          <div role="radiogroup" aria-label="Subject" className="qs-subjects">
            {data.subjects.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={subjectId === s.id} className={`chip${subjectId === s.id ? ' is-on' : ''}`} onClick={() => pickSubject(s.id)}>
                <SubjectDot subject={s} />
                {s.name}
              </button>
            ))}
          </div>

          <div className="qs-block">
            <p className="eyebrow" id="qs-timer">
              Timer
            </p>
            <div role="radiogroup" aria-labelledby="qs-timer" className="segmented">
              {MODES.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={`segment${mode === m.id ? ' is-on' : ''}`} onClick={() => setMode(m.id)}>
                  <span>{m.label}</span>
                  <small>{m.blurb}</small>
                </button>
              ))}
            </div>
            {mode === 'countdown' && (
              <div className="chips" role="group" aria-label="Minutes">
                {cdChoices.map((m) => (
                  <button key={m} type="button" className={`chip${countdown === String(m) ? ' is-on' : ''}`} aria-pressed={countdown === String(m)} onClick={() => setCountdown(String(m))}>
                    {m} min
                  </button>
                ))}
              </div>
            )}
            {mode === 'pomodoro' && (
              <div className="chips" role="group" aria-label="Focus and break">
                {pomoChoices.map((p) => (
                  <button key={p.id} type="button" className={`chip${presetOn(p) ? ' is-on' : ''}`} aria-pressed={presetOn(p)} onClick={() => applyPreset(p)}>
                    {p.focus} / {p.brk} min
                  </button>
                ))}
                {customPomo && (
                  <button type="button" className="chip is-on" aria-pressed="true">
                    {customPomo} min
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="qs-block">
            <p className="eyebrow" id="qs-scene">
              While you study
            </p>
            <div role="radiogroup" aria-labelledby="qs-scene" className="segmented segmented-4">
              <button type="button" role="radio" aria-checked={scene === 'honeycomb'} className={`segment${scene === 'honeycomb' ? ' is-on' : ''}`} onClick={() => setScene('honeycomb')}>
                <span>Honeycomb</span>
                <small>Fill honey cells</small>
              </button>
              <button type="button" role="radio" aria-checked={scene === 'car'} disabled={allCollected} className={`segment${scene === 'car' ? ' is-on' : ''}`} onClick={() => setScene('car')}>
                <span>Build a car</span>
                <small>{allCollected ? 'Garage full' : 'Collect cars'}</small>
              </button>
              <button type="button" role="radio" aria-checked={scene === 'minimal'} className={`segment${scene === 'minimal' ? ' is-on' : ''}`} onClick={() => setScene('minimal')}>
                <span>Minimal</span>
                <small>Just a ring</small>
              </button>
              {raceSegment}
            </div>
            {scene === 'race' && canRace && (
              <>
                {racePicker('q')}
                <p className="muted small qs-note">The cars race laps while your timer runs. A new Grand Prix starts after each one.</p>
              </>
            )}
            {car && (
              <div className="qs-summary">
                <div className="qs-summary-text">
                  <strong>
                    {car.brand} {car.model}
                  </strong>
                  <span className="muted small">
                    {carProgress > 0 ? `${Math.floor(carProgress * 100)}% built` : 'Not started'} · {buildTimeLabel(car)} to build
                  </span>
                </div>
                <button type="button" className="link-btn" onClick={() => openMore('scene-h')}>
                  Change car
                </button>
              </div>
            )}
          </div>

          {errors.form && (
            <p className="field-error" role="alert">
              {errors.form}
            </p>
          )}
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => submit()} autoFocus disabled={!chosen}>
            <Icon name="play" size={18} /> Start {chosen?.name ?? ''}
            {mode === 'countdown' && Number.isInteger(cdNum) && cdNum > 0 ? ` · ${formatDuration(cdNum * MIN)}` : ''}
          </button>
          <p className="muted small qs-note">
            <button type="button" className="link-btn" onClick={() => openMore()}>
              Topic, goal, sound, friends
            </button>{' '}
            · Remembers your choices for each subject.
          </p>
        </section>
      </>
    );
  }

  return (
    <div className="page">
      <header className="study-head">
        {data.subjects.length > 0 && !room && (
          <button type="button" className="icon-btn" aria-label="Back to quick start" onClick={() => setCustomising(false)}>
            <Icon name="chevron" className="flip-x" />
          </button>
        )}
        <div>
          <h1 className="page-title">{chosen ? `${chosen.name} session` : 'Start studying'}</h1>
          <p className="page-sub">Pick a subject and begin. Everything else is optional.</p>
        </div>
      </header>

      <form ref={formRef} onSubmit={submit} noValidate className="stack">
        {room && (
          <div className="banner banner-info">
            <Icon name="users" />
            <div>
              <p>
                <strong>{room.name}</strong> <DemoBadge>Demo room</DemoBadge>
              </p>
              <p className="muted">
                {room.blurb} The timer settings come from the room.{' '}
                <button type="button" className="link-btn" onClick={() => setParams({}, { replace: true })}>
                  Leave room
                </button>
              </p>
            </div>
          </div>
        )}

        <section className="card" aria-labelledby="subj-h">
          <h2 id="subj-h" className="card-title">
            Subject
          </h2>
          {data.subjects.length > 0 && (
            <div role="radiogroup" aria-labelledby="subj-h" className="chips">
              {data.subjects.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={subjectId === s.id}
                  className={`chip${subjectId === s.id ? ' is-on' : ''}`}
                  onClick={() => pickSubject(s.id)}
                >
                  <SubjectDot subject={s} />
                  {s.name}
                </button>
              ))}
              {!addingSubject && (
                <button type="button" className="chip chip-add" onClick={() => setAddingSubject(true)}>
                  <Icon name="plus" size={16} /> New subject
                </button>
              )}
            </div>
          )}
          {errors.subject && (
            <p className="field-error" role="alert">
              {errors.subject}
            </p>
          )}
          {addingSubject && (
            <div className="inline-form">
              <Field label="New subject name" htmlFor="new-subject" error={errors.newSubject}>
                <input
                  id="new-subject"
                  value={newSubject}
                  maxLength={60}
                  autoComplete="off"
                  aria-invalid={!!errors.newSubject}
                  aria-describedby={errors.newSubject ? 'new-subject-err' : undefined}
                  placeholder="e.g. Physics"
                  onChange={(e) => setNewSubject(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      createSubject();
                    }
                  }}
                />
              </Field>
              <div className="row">
                <button type="button" className="btn btn-secondary" onClick={createSubject}>
                  Add subject
                </button>
                {data.subjects.length > 0 && (
                  <button type="button" className="btn btn-quiet" onClick={() => { setAddingSubject(false); setNewSubject(''); setErrors((e) => omit(e, 'newSubject')); }}>
                    Cancel
                  </button>
                )}
              </div>
            </div>
          )}
          <details className="more" open={detailsOpen || !!errors.topic || !!errors.goal} onToggle={(e) => setDetailsOpen(e.currentTarget.open)}>
            <summary>
              <span>Add details</span>
              <small className="muted">
                {topic || goal || tasks.length ? [topic && 'topic', goal && 'goal', tasks.length && `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`].filter(Boolean).join(' · ') : 'Topic, goal, plan'}
              </small>
            </summary>
            <div className="more-body">
              <div className="grid-2">
                <Field label="Topic (optional)" htmlFor="topic" error={errors.topic}>
                  <input id="topic" value={topic} maxLength={100} autoComplete="off" placeholder="e.g. Integration by parts" aria-invalid={!!errors.topic} onChange={(e) => setTopic(e.target.value)} />
                </Field>
                <Field label="Goal for this session (optional)" htmlFor="goal" error={errors.goal}>
                  <input id="goal" value={goal} maxLength={140} autoComplete="off" placeholder="e.g. Finish problem set 4" aria-invalid={!!errors.goal} onChange={(e) => setGoal(e.target.value)} />
                </Field>
              </div>
              <div className="field">
                <label htmlFor="plan-new">Plan (optional)</label>
                <div className="task-add">
                  <input
                    id="plan-new"
                    value={taskText}
                    maxLength={100}
                    autoComplete="off"
                    enterKeyHint="done"
                    placeholder="e.g. Past paper, section B"
                    onChange={(e) => setTaskText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addTask();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-secondary" disabled={!taskText.trim() || tasks.length >= 12} onClick={addTask}>
                    Add
                  </button>
                </div>
                {tasks.length > 0 && (
                  <ul className="plan-chips" aria-label="Your plan">
                    {tasks.map((t) => (
                      <li key={t}>
                        <span>{t}</span>
                        <button type="button" aria-label={`Remove “${t}”`} onClick={() => setTasks(tasks.filter((x) => x !== t))}>
                          <Icon name="x" size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="hint">You’ll tick these off during the session.</p>
              </div>
            </div>
          </details>
          <details className="more">
            <summary>
              <span>Study sound</span>
              <small className="muted">{AMBIENT_SOUNDS.find((a) => a.id === data.settings.ambient)?.label ?? 'Off'}</small>
            </summary>
            <div className="more-body">
              <SoundPicker canPreview />
            </div>
          </details>
        </section>

        <section className="card" aria-labelledby="mode-h">
          <h2 id="mode-h" className="card-title">
            Timer
          </h2>
          <div className="chips" role="group" aria-label="Quick picks">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className={`chip${presetOn(p) ? ' is-on' : ''}`} aria-pressed={presetOn(p)} disabled={locked} onClick={() => applyPreset(p)}>
                {p.label}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-labelledby="mode-h" className="segmented">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                disabled={locked && room?.mode !== m.id}
                className={`segment${mode === m.id ? ' is-on' : ''}`}
                onClick={() => setMode(m.id)}
              >
                <span>{m.label}</span>
                <small>{m.blurb}</small>
              </button>
            ))}
          </div>

          {mode === 'countdown' && (
            <div className="mode-panel">
              <div className="chips" role="group" aria-label="Countdown presets">
                {PRESET_COUNTDOWNS.map((m) => (
                  <button key={m} type="button" className={`chip${countdown === String(m) ? ' is-on' : ''}`} aria-pressed={countdown === String(m)} onClick={() => setCountdown(String(m))}>
                    {m} min
                  </button>
                ))}
              </div>
              <Field label="Minutes" htmlFor="cd" error={errors.countdown}>
                <input id="cd" inputMode="numeric" value={countdown} aria-invalid={!!errors.countdown} onChange={(e) => setCountdown(e.target.value)} />
              </Field>
            </div>
          )}

          {mode === 'pomodoro' && (
            <div className="mode-panel">
              <p className="muted small">
                Focus blocks are counted as study time. Breaks are not. After {pomo.cycles || '…'} focus blocks you get a long break.
              </p>
              <div className="grid-4">
                <Field label="Focus (min)" htmlFor="pf" error={errors.focus}>
                  <input id="pf" inputMode="numeric" value={pomo.focus} disabled={locked} aria-invalid={!!errors.focus} onChange={(e) => setPomo({ ...pomo, focus: e.target.value })} />
                </Field>
                <Field label="Break (min)" htmlFor="pb" error={errors.brk}>
                  <input id="pb" inputMode="numeric" value={pomo.brk} disabled={locked} aria-invalid={!!errors.brk} onChange={(e) => setPomo({ ...pomo, brk: e.target.value })} />
                </Field>
                <Field label="Long break (min)" htmlFor="pl" error={errors.long}>
                  <input id="pl" inputMode="numeric" value={pomo.long} disabled={locked} aria-invalid={!!errors.long} onChange={(e) => setPomo({ ...pomo, long: e.target.value })} />
                </Field>
                <Field label="Blocks before long" htmlFor="pc" error={errors.cycles}>
                  <input id="pc" inputMode="numeric" value={pomo.cycles} disabled={locked} aria-invalid={!!errors.cycles} onChange={(e) => setPomo({ ...pomo, cycles: e.target.value })} />
                </Field>
              </div>
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="scene-h">
          <h2 id="scene-h" className="card-title">
            While you study
          </h2>
          <div role="radiogroup" aria-labelledby="scene-h" className="segmented segmented-4">
            <button type="button" role="radio" aria-checked={scene === 'honeycomb'} className={`segment${scene === 'honeycomb' ? ' is-on' : ''}`} onClick={() => setScene('honeycomb')}>
              <span>Honeycomb</span>
              <small>Fill honey cells</small>
            </button>
            <button type="button" role="radio" aria-checked={scene === 'car'} disabled={allCollected} className={`segment${scene === 'car' ? ' is-on' : ''}`} onClick={() => setScene('car')}>
              <span>Build a car</span>
              <small>{allCollected ? 'Garage full' : 'Collect cars'}</small>
            </button>
            <button type="button" role="radio" aria-checked={scene === 'minimal'} className={`segment${scene === 'minimal' ? ' is-on' : ''}`} onClick={() => setScene('minimal')}>
              <span>Minimal</span>
              <small>Just a ring</small>
            </button>
            {raceSegment}
          </div>

          {scene === 'race' && canRace && (
            <>
              <p className="muted small">Two cars from your garage race laps while the timer runs. When a Grand Prix ends, the next one starts, and you see who won at the end.</p>
              {racePicker('f')}
              {errors.race && (
                <p className="field-error" role="alert">
                  {errors.race}
                </p>
              )}
            </>
          )}
          {scene === 'honeycomb' && <p className="muted small">Every 5 minutes of focus fills a honey cell, and your cells grow into your hive.</p>}
          {scene === 'minimal' && <p className="muted small">A plain progress ring. Honey from timed sessions still goes into your hive.</p>}
          {scene === 'car' && (
            <>
              <p className="muted small">Pick a car. The longer you focus, the more of it gets built: frame, wheels, suspension, engine, body, paint. Progress carries over between sessions, and finished cars go in your garage.</p>
              <div role="radiogroup" aria-label="How to browse cars" className="segmented segmented-sm">
                <button type="button" role="radio" aria-checked={carView === 'tier'} className={`segment${carView === 'tier' ? ' is-on' : ''}`} onClick={() => setCarView('tier')}>
                  By tier
                </button>
                <button type="button" role="radio" aria-checked={carView === 'az'} className={`segment${carView === 'az' ? ' is-on' : ''}`} onClick={() => setCarView('az')}>
                  A to Z
                </button>
              </div>
              {carView === 'az' && (
                <div role="radiogroup" aria-label="Brand starts with" className="tier-chips letter-chips">
                  {LETTERS.map((l) => {
                    const inLetter = carsWithLetter(l);
                    const left = inLetter.filter((c) => !collected.has(c.id)).length;
                    return (
                      <button
                        key={l}
                        type="button"
                        role="radio"
                        aria-checked={letter === l}
                        className={`chip${letter === l ? ' is-on' : ''}`}
                        onClick={() => {
                          setLetter(l);
                          const pick = bestIn(inLetter);
                          if (pick) setCarId(pick.id);
                          setErrors((e) => omit(e, 'car'));
                        }}
                      >
                        {l}
                        <span className="sr-only">, {left} left to build</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div role="radiogroup" aria-label="Car tier" className="tier-chips" hidden={carView !== 'tier'}>
                {TIERS.map((t) => {
                  const inTier = carsInTier(t.n);
                  const left = inTier.filter((c) => !collected.has(c.id)).length;
                  return (
                    <button
                      key={t.n}
                      type="button"
                      role="radio"
                      aria-checked={tier === t.n}
                      className={`chip${tier === t.n ? ' is-on' : ''}`}
                      onClick={() => {
                        setTier(t.n);
                        const pick = bestIn(inTier);
                        if (pick) setCarId(pick.id);
                        setErrors((e) => omit(e, 'car'));
                      }}
                    >
                      {t.name} · {t.buildMin >= 60 ? `${t.buildMin / 60}h` : `${t.buildMin}m`}
                      <span className="sr-only">, {left} left to build</span>
                    </button>
                  );
                })}
              </div>
              <p className="muted small">{carView === 'tier' ? TIERS[tier - 1].blurb : 'Brands from A to Z. Each car shows how long it takes to build.'}</p>
              <div role="radiogroup" aria-label="Choose a car" className="car-picker">
                {(carView === 'tier' ? carsInTier(tier as Tier['n']) : carsWithLetter(letter)).map((car) => {
                  const owned = collected.has(car.id);
                  const progress = owned ? 1 : Math.min(1, (data.builds[car.id] ?? 0) / buildMs(car));
                  const selected = carId === car.id;
                  return (
                    <button
                      key={car.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={owned}
                      className={`car-option${selected ? ' is-on' : ''}${owned ? ' is-owned' : ''}`}
                      onClick={() => {
                        setCarId(car.id);
                        setErrors((e) => omit(e, 'car'));
                      }}
                    >
                      {owned ? <CarPhoto car={car} /> : <CarArt car={car} locked label="" />}
                      {!owned && progress > 0 && <Bar value={progress} label={`${car.name} build progress`} />}
                      <small className="car-brand">{car.brand}</small>
                      <span className="car-option-name">{car.model}</span>
                      <small className="muted">{owned ? 'In your garage' : `${progress > 0 ? `${Math.floor(progress * 100)}% built` : 'Not started'}${carView === 'az' ? ` · ${buildTimeLabel(car)}` : ''}`}</small>
                    </button>
                  );
                })}
              </div>
              <p className="muted small">
                <Link to="/garage" className="link-btn">
                  See your whole garage
                </Link>
              </p>
              {errors.car && (
                <p className="field-error" role="alert">
                  {errors.car}
                </p>
              )}
            </>
          )}
        </section>

        {!room && live && (
          <section className="card" aria-labelledby="fr-h">
            <h2 id="fr-h" className="card-title">
              Study with friends
            </h2>
            <p className="muted small">
              Friends you’ve accepted can see when you’re studying if you share your status.{' '}
              <Link to="/settings#privacy" className="link-btn">
                Privacy settings
              </Link>
            </p>
          </section>
        )}

        {!room && !live && (
          <section className="card" aria-labelledby="fr-h">
            <div className="card-head">
              <h2 id="fr-h" className="card-title">
                Study with friends
              </h2>
              <DemoBadge>Demo</DemoBadge>
            </div>
            {presences.length === 0 ? (
              <p className="muted">Add friends on the Friends tab to study alongside them.</p>
            ) : (
              <>
                <p className="muted small">Chosen friends show next to your timer. They’re simulated on this device — nobody is invited or notified.</p>
                <ul className="pick-list">
                  {presences.map(({ f, p }) => (
                    <li key={f.id}>
                      <label className="pick">
                        <input type="checkbox" checked={friendIds.includes(f.id)} onChange={() => toggleFriend(f.id)} />
                        <FriendAvatar friend={f} state={p.state} size={34} />
                        <span className="pick-name">{f.name}</span>
                        <StateBadge state={p.state} />
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}

        {room && (
          <section className="card" aria-label="Friends in this room">
            <h2 className="card-title">In the room now</h2>
            {roomMates.length === 0 ? (
              <p className="muted">{live ? 'None of your friends are in this room right now.' : 'No simulated friends are in this room right now. You’ll have it to yourself.'}</p>
            ) : (
              <ul className="avatar-row">
                {roomMates.map((r) => (
                  <li key={r.removeId}>
                    <FriendAvatar friend={r} state={r.state} size={36} /> {r.name}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {errors.form && (
          <p className="field-error" role="alert">
            {errors.form}
          </p>
        )}

        <div className="sticky-action">
          <button type="submit" className="btn btn-primary btn-lg btn-block">
            <Icon name="play" size={18} /> Start focus
            {mode === 'countdown' && Number.isInteger(toNum(countdown)) && toNum(countdown) > 0 ? ` · ${formatDuration(toNum(countdown) * MIN)}` : ''}
          </button>
        </div>
      </form>
    </div>
  );
}
