import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { dismissSummary, setSessionFocus, useStore } from '../store/store';
import { haptic } from '../hooks/hooks';
import { Bee, type BeePose } from '../components/Bee';
import { Burst } from '../components/Burst';
import { useCountUp } from '../hooks/useCountUp';
import { CarPhoto } from '../components/CarPhoto';
import { Icon } from '../components/Icon';
import { Bar } from '../components/bits';
import { ComeBackCard } from '../components/ComeBackCard';
import { FOCUS_LABELS } from '../components/SessionExtras';
import { shareSummary } from '../components/SummaryCard';
import { carById } from '../data/cars';
import { tomorrowNudge } from '../lib/focus';
import { STREAK_MILESTONES } from '../lib/stats';
import { MIN, dayKey, daysBetween, formatDuration } from '../lib/time';
import type { FocusRating } from '../types';

interface Row {
  icon: 'flame' | 'flag' | 'check';
  title: string;
  sub?: string;
  badge?: string;
}

/**
 * One reward screen after every saved session, in this order: the session you just finished, the honey it earned (and why), where today stands,
 * anything special it did (streak, car, rank), a kind word about tomorrow, and an optional focus rating. Done is the main button; another round and sharing are
 * quieter. At most one gentle offer (install or reminders) waits underneath, so nothing competes with finishing.
 */
export default function Reward() {
  const { data, summary } = useStore();
  const navigate = useNavigate();
  const session = summary ? data.sessions.find((s) => s.id === summary.sessionId) : undefined;
  const [rating, setRating] = useState<FocusRating | undefined>(session?.focus);
  const cellsShown = useCountUp(summary?.cellsAdded ?? 0);
  // Where the student chose to go. Clearing the summary re-renders this page before the navigation lands, and the redirect below used to win,
  // so "Another round" ended up on Home. It now goes where it was asked to.
  const leavingTo = useRef<string | null>(null);
  if (!summary) return <Navigate to={leavingTo.current ?? '/'} replace />;

  const subject = data.subjects.find((s) => s.id === summary.subjectId);
  const short = summary.studiedMs < MIN;
  const milestone = summary.streakExtended && STREAK_MILESTONES.includes(summary.streakDays);
  const car = summary.car ? carById(summary.car.id) : undefined;
  const raceCarsList = summary.race ? summary.race.cars.map((id) => carById(id)) : [];
  const raceWinner = summary.race ? raceCarsList[summary.race.winner] : undefined;
  const raceLoser = summary.race ? raceCarsList[1 - summary.race.winner] : undefined;
  const title = summary.car?.completed ? 'Car complete!' : summary.rankUp ? 'New bee rank!' : summary.goalReached ? 'Goal reached!' : short ? 'Saved.' : 'Nice focus.';
  const pose: BeePose = short ? 'idle' : 'celebrating';

  const rows: Row[] = [];
  if (summary.rankUp) rows.push({ icon: 'flag', title: `New bee rank: ${summary.rankUp.to}`, sub: `Up from ${summary.rankUp.from}` });
  if (milestone) rows.push({ icon: 'flag', title: `${summary.streakDays} days in a row`, sub: 'A milestone', badge: '+1' });
  else if (summary.streakExtended) rows.push({ icon: 'flame', title: summary.streakDays > 1 ? `${summary.streakDays}-day streak` : 'Streak started', badge: summary.streakDays > 1 ? '+1' : undefined });
  if (summary.newBestStreak && !milestone) rows.push({ icon: 'check', title: 'Your longest streak yet' });
  if (summary.freezeEarned) rows.push({ icon: 'flame', title: 'Streak freeze earned', sub: 'It will cover a missed day for you', badge: '+1' });
  if (summary.goalReached) rows.push({ icon: 'check', title: 'Daily goal reached', sub: `${formatDuration(summary.todayMs)} today` });
  if (summary.tasks && summary.tasks.total > 0) rows.push({ icon: 'check', title: summary.tasks.done === summary.tasks.total ? `Plan complete: all ${summary.tasks.total} done` : `Plan: ${summary.tasks.done} of ${summary.tasks.total} done` });

  const detail = [formatDuration(summary.studiedMs), subject?.name, session?.topic].filter(Boolean).join(' · ');
  const todayPct = summary.dailyGoalMs > 0 ? summary.todayMs / summary.dailyGoalMs : 0;

  // A kind word about tomorrow. A nearby exam is worth a mention; a missed day never is.
  const today = dayKey(Date.now());
  const nextExam = data.exams.filter((e) => !e.demo && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const nudge = tomorrowNudge({
    streakDays: summary.streakDays,
    cellsToday: summary.cellsAdded,
    examDays: nextExam ? daysBetween(today, nextExam.date) : null,
    examSubject: nextExam ? data.subjects.find((s) => s.id === nextExam.subjectId)?.name : undefined,
  });

  function rate(n: FocusRating) {
    const next = rating === n ? undefined : n;
    setRating(next);
    setSessionFocus(summary!.sessionId, next);
    haptic('tap', data.settings.haptics);
  }

  function leave(to: string) {
    leavingTo.current = to;
    dismissSummary();
    navigate(to, { replace: true });
  }

  return (
    <div className="rw">
      <header className="rw-head">
        <div className="pop-in rw-bee">
          <Bee pose={pose} size={120} />
          {!short && <Burst count={20} />}
        </div>
        <h1 className="rw-title">{title}</h1>
        <p className="muted">{detail}</p>
      </header>

      {summary.cellsAdded > 0 ? (
        <section className="card rw-cells" aria-label="Honey earned">
          <span className="rw-hex pop-in" aria-hidden="true">
            +{cellsShown}
          </span>
          <div className="rw-cells-text">
            <strong>
              {summary.cellsAdded} honey {summary.cellsAdded === 1 ? 'cell' : 'cells'}
            </strong>
            <span className="muted small">Every 5 focused minutes fills one and grows your hive.</span>
            {summary.goldenEarned && <span className="rw-golden">Incl. a golden cell · 25 min straight</span>}
          </div>
        </section>
      ) : (
        !short && (
          <p className="muted small rw-no-cells">A honey cell fills with every 5 focused minutes. Next time.</p>
        )
      )}

      {summary.race && raceWinner && raceLoser && (
        <section className="card rw-race pop-in" aria-label="Race result">
          <p className="eyebrow">{summary.race.debut ? 'Debut race' : 'Race result'}</p>
          <p className="rw-race-title">
            <span className="rw-race-flag" aria-hidden="true">
              🏁
            </span>{' '}
            {summary.race.wins[0] + summary.race.wins[1] === 0
              ? `${raceWinner.name} was leading`
              : summary.race.debut
                ? summary.race.winner === 0
                  ? `${raceWinner.name} wins its debut`
                  : `${raceWinner.name} wins the debut`
                : `${raceWinner.name} wins`}
            {summary.race.upset && <span className="race-upset">Upset</span>}
          </p>
          <p className="muted small">
            {summary.race.wins[0] + summary.race.wins[1] === 0
              ? `No Grand Prix finished this time. ${raceWinner.name} was ahead when you stopped.`
              : summary.race.photoFinish
                ? `Level on wins at ${summary.race.wins[0]} each, and ${raceWinner.name} was ahead on the track at the end.`
                : `${raceWinner.name} won ${summary.race.wins[summary.race.winner]} of ${summary.race.wins[0] + summary.race.wins[1]} ${summary.race.wins[0] + summary.race.wins[1] === 1 ? 'Grand Prix' : 'Grands Prix'}. ${raceLoser.name} won ${summary.race.wins[1 - summary.race.winner]}.`}
          </p>
        </section>
      )}

      <section className="card rw-today" aria-label="Today">
        <div className="rw-today-top">
          <strong>Today</strong>
          <span className="muted small">
            {formatDuration(summary.todayMs)} of {formatDuration(summary.dailyGoalMs)}
            {summary.goalReached ? ' · goal reached' : ''}
          </span>
        </div>
        <Bar value={todayPct} label="Today's goal" />
      </section>

      {(rows.length > 0 || summary.car) && (
        <ul className="rw-rows" aria-label="What this session did">
          {rows.map((r, i) => (
            <li key={r.title} className="rw-row rise" style={{ animationDelay: `${120 + i * 100}ms` }}>
              <span className={`rw-ico ${r.icon === 'check' ? 'green' : 'honey'}`}>
                <Icon name={r.icon} size={20} />
              </span>
              <span className="rw-row-text">
                <strong>{r.title}</strong>
                {r.sub && <span className="muted small">{r.sub}</span>}
              </span>
              {r.badge && <span className="tag tag-green">{r.badge}</span>}
            </li>
          ))}
          {summary.car && (
            <li className="rw-row rw-car rise" style={{ animationDelay: `${120 + rows.length * 100}ms` }}>
              {summary.car.completed && car && <CarPhoto car={car} className="rw-car-photo" />}
              <span className="rw-row-text">
                <strong>{summary.car.completed ? `${summary.car.name} is in your garage` : `${summary.car.name}: ${Math.floor(summary.car.progress * 100)}% built`}</strong>
                {!summary.car.completed && <Bar value={summary.car.progress} color="var(--honey)" label={`${summary.car.name} build progress`} />}
              </span>
            </li>
          )}
        </ul>
      )}

      <p className="rw-nudge">{nudge}</p>

      <div className="rw-rate">
        <p id="rw-rate-h" className="rw-rate-title">
          How focused did it feel?
        </p>
        <div role="radiogroup" aria-labelledby="rw-rate-h" className="rw-hexes">
          {([1, 2, 3, 4, 5] as FocusRating[]).map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} of 5, ${FOCUS_LABELS[n]}`} className={`rw-rate-hex${rating != null && n <= rating ? ' on' : ''}`} onClick={() => rate(n)}>
              {n}
            </button>
          ))}
        </div>
        <p className="muted small" aria-live="polite">
          {rating ? FOCUS_LABELS[rating] : 'Optional. It helps Progress show when you focus best.'}
        </p>
      </div>

      <div className="rw-actions">
        <button type="button" className="btn btn-primary btn-lg btn-block rw-done" onClick={() => leave('/')} autoFocus>
          Done
        </button>
        <div className="rw-secondary">
          <button type="button" className="link-btn" onClick={() => leave('/study?from=reward')}>
            Another round
          </button>
          {!short && (
            <button type="button" className="link-btn rw-share" onClick={() => void shareSummary(summary, subject)}>
              <Icon name="share" size={16} /> Share with a friend
            </button>
          )}
        </div>
      </div>

      <ComeBackCard />
    </div>
  );
}
