import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { carById, type Car } from '../data/cars';
import { useFriendShowcase } from '../cloud/useFriendShowcase';
import { Icon } from '../components/Icon';
import { RaceScene } from '../components/RaceScene';
import { EmptyState } from '../components/bits';
import { useNow } from '../hooks/hooks';
import { DUEL_SPEED, duelSetup, duelWinner } from '../lib/duel';
import { createRace, isUpset } from '../lib/race';
import { dayKey } from '../lib/time';
import { useStore } from '../store/store';

const YOU = '#ffd34d';
const THEM = '#58c4aa';

/** One of your cars against one of a friend's. Both of you see the same race, so the result is one you can compare. */
export default function Duel() {
  const { friendId = '', carId = '' } = useParams();
  const { data } = useStore();
  const { row, profile, error } = useFriendShowcase(friendId);
  const theirCar = carById(carId);
  const theyOwnIt = !!profile?.cars.some((c) => c.id === carId);

  const owned = useMemo(
    () =>
      [...data.garage]
        .sort((a, b) => b.at - a.at)
        .map((g) => carById(g.carId))
        .filter((c): c is Car => !!c),
    [data.garage],
  );
  const [pick, setPick] = useState<string | undefined>(undefined);
  const mine = owned.find((c) => c.id === pick) ?? owned[0];

  const [round, setRound] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [frozen, setFrozen] = useState<number | null>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const now = useNow(!!mine && frozen == null, 200);
  const today = dayKey(now);

  const duel = mine && theirCar ? duelSetup(today, mine, theirCar, round) : null;
  const race = useMemo(() => (duel ? createRace(duel.seed, duel.carA, duel.carB) : null), [duel?.seed, duel?.carA.id, duel?.carB.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const elapsed = frozen ?? Math.max(0, (now - startedAt) * DUEL_SPEED);
  const state = race ? race.at(elapsed) : null;

  // The first Grand Prix decides the duel: when someone crosses the line, freeze on the celebration and show the result.
  if (state && frozen == null && state.celebrating && state.justWon != null && duel) {
    setFrozen(elapsed);
    const youWon = duelWinner(state.justWon, duel.mineIsA) === 'you';
    setScore(([y, t]) => (youWon ? [y + 1, t] : [y, t + 1]));
  }

  function rematch() {
    setRound((r) => r + 1);
    setStartedAt(Date.now());
    setFrozen(null);
  }

  const friendName = row?.name ?? 'your friend';

  if (!row) {
    return (
      <div className="page">
        <section className="card">
          <EmptyState title="Friend not found" body="They may have been removed from your list." action={<Link to="/friends" className="btn btn-secondary">Back to Friends</Link>} />
        </section>
      </div>
    );
  }

  const header = (
    <header className="page-head gr-head">
      <Link to={`/friends/${encodeURIComponent(friendId)}`} className="icon-btn" aria-label={`Back to ${friendName}’s profile`}>
        <Icon name="chevron" className="flip-x" />
      </Link>
      <div>
        <h1 className="page-title">Duel</h1>
        <p className="page-sub">You against {friendName}</p>
      </div>
    </header>
  );

  if (error) {
    return (
      <div className="page">
        {header}
        <section className="card" role="alert">
          <p>{error}</p>
        </section>
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="page">
        {header}
        <section className="card" aria-busy="true">
          <p className="muted">Loading {friendName}’s garage…</p>
        </section>
      </div>
    );
  }
  if (!theirCar || !theyOwnIt) {
    return (
      <div className="page">
        {header}
        <section className="card">
          <EmptyState title="That car isn’t in their garage" body={`${friendName} hasn’t built it, so there’s nothing to race.`} action={<Link to={`/friends/${encodeURIComponent(friendId)}`} className="btn btn-secondary">Back to their profile</Link>} />
        </section>
      </div>
    );
  }
  if (!mine || !duel || !state) {
    return (
      <div className="page">
        {header}
        <section className="card">
          <h2 className="card-title">You need a car to race</h2>
          <p className="muted">Build one by studying, then come back and take on {friendName}’s {theirCar.name}.</p>
          <Link to="/study" className="btn btn-primary">
            Start a build
          </Link>
        </section>
      </div>
    );
  }

  const finished = frozen != null && state.justWon != null;
  const winner = finished ? duelWinner(state.justWon as 0 | 1, duel.mineIsA) : null;
  const upset = finished ? isUpset(duel.carA, duel.carB, state.justWon as 0 | 1) : false;
  const colorOf = (car: 'mine' | 'theirs') => (car === 'mine' ? (duel.mineIsA ? YOU : THEM) : duel.mineIsA ? THEM : YOU);

  return (
    <div className="page duel-page">
      {header}

      <div className="duel-vs" role="group" aria-label="The cars">
        <span>
          <i style={{ background: colorOf('mine') }} /> Your {mine.model}
        </span>
        <b>vs</b>
        <span>
          <i style={{ background: colorOf('theirs') }} /> {friendName}’s {theirCar.model}
        </span>
      </div>

      <RaceScene carA={duel.carA} carB={duel.carB} seed={duel.seed} tMs={elapsed} running={frozen == null} speed={DUEL_SPEED} />

      {finished ? (
        <section className="card duel-result pop-in" aria-live="polite">
          <p className="eyebrow">Result</p>
          <p className="duel-result-title">
            {winner === 'you' ? `Your ${mine.name} beat ${friendName}’s ${theirCar.name}` : `${friendName}’s ${theirCar.name} beat your ${mine.name}`}
            {upset && <span className="race-upset">Upset</span>}
          </p>
          <p className="muted small">
            Score today: you {score[0]}, {friendName} {score[1]}.{' '}
            {winner === 'you' ? 'Tell them to open the same duel and they will see the same race.' : 'A rematch gives you a fresh race.'}
          </p>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={rematch}>
              Rematch
            </button>
            <Link to={`/friends/${encodeURIComponent(friendId)}`} className="btn btn-quiet">
              Back to {friendName}
            </Link>
          </div>
        </section>
      ) : (
        <p className="muted small race-tip">Tap the picture to change the camera.</p>
      )}

      {owned.length > 1 && (
        <section className="card race-pick" aria-label="Choose your car">
          <div className="field">
            <label htmlFor="duel-mine">
              <span className="race-dot" style={{ background: colorOf('mine') }} /> Your car
            </label>
            <select
              id="duel-mine"
              value={mine.id}
              onChange={(e) => {
                setPick(e.target.value);
                setRound(0);
                setScore([0, 0]);
                setStartedAt(Date.now());
                setFrozen(null);
              }}
            >
              {owned.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}
    </div>
  );
}
