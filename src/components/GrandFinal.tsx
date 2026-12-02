import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { carById, type Car } from '../data/cars';
import { RaceScene } from './RaceScene';
import { useNow } from '../hooks/hooks';
import { DUEL_SPEED, duelSetup, duelWinner } from '../lib/duel';
import { bestCar, finalRival } from '../lib/league';
import { createRace, isUpset } from '../lib/race';
import { useStore } from '../store/store';

const YOU = '#ffd34d';
const THEM = '#58c4aa';

/**
 * The weekly Grand Final: your best car against this week's league champion, a car from the tier that matches your league.
 * Everything is worked out from the week and your cars, so nothing is stored.
 */
export function GrandFinal({ weekStart, leagueId, leagueName }: { weekStart: string; leagueId: string; leagueName: string }) {
  const { data } = useStore();
  const owned = useMemo(
    () =>
      [...data.garage]
        .sort((a, b) => b.at - a.at)
        .map((g) => ({ car: carById(g.carId), at: g.at }))
        .filter((g): g is { car: Car; at: number } => !!g.car),
    [data.garage],
  );
  const rival = finalRival(weekStart, leagueId);
  const [pick, setPick] = useState<string | undefined>(undefined);
  const mine = owned.find((g) => g.car.id === pick)?.car ?? bestCar(owned);

  const [round, setRound] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [frozen, setFrozen] = useState<number | null>(null);
  const now = useNow(!!mine && frozen == null, 200);

  const duel = mine ? duelSetup(`final-${weekStart}`, mine, rival, round) : null;
  const race = useMemo(() => (duel ? createRace(duel.seed, duel.carA, duel.carB) : null), [duel?.seed, duel?.carA.id, duel?.carB.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const elapsed = frozen ?? Math.max(0, (now - startedAt) * DUEL_SPEED);
  const state = race ? race.at(elapsed) : null;

  if (state && frozen == null && state.celebrating && state.justWon != null) setFrozen(elapsed);

  function restart(nextRound: number) {
    setRound(nextRound);
    setStartedAt(Date.now());
    setFrozen(null);
  }

  if (!mine || !duel || !state) {
    return (
      <section className="card" aria-labelledby="gf-h">
        <h2 id="gf-h" className="card-title">
          Grand Final
        </h2>
        <p className="muted">Each week your best car races the league champion. Build a car by studying to take part.</p>
        <Link to="/study" className="btn btn-primary">
          Start a build
        </Link>
      </section>
    );
  }

  const finished = frozen != null && state.justWon != null;
  const youWon = finished && duelWinner(state.justWon as 0 | 1, duel.mineIsA) === 'you';
  const upset = finished ? isUpset(duel.carA, duel.carB, state.justWon as 0 | 1) : false;
  const colorOf = (side: 'mine' | 'rival') => (side === 'mine' ? (duel.mineIsA ? YOU : THEM) : duel.mineIsA ? THEM : YOU);

  return (
    <section className="card gf-card" aria-labelledby="gf-h">
      <div className="card-head">
        <h2 id="gf-h" className="card-title">
          Grand Final
        </h2>
        <span className="tag tag-honey">{leagueName} champion</span>
      </div>
      <p className="muted small">Your best car against this week’s champion: a {rival.name}, from the tier that matches your league. Climb a league and the champion gets tougher.</p>

      <div className="duel-vs" role="group" aria-label="The cars">
        <span>
          <i style={{ background: colorOf('mine') }} /> Your {mine.model}
        </span>
        <b>vs</b>
        <span>
          <i style={{ background: colorOf('rival') }} /> {rival.model}
        </span>
      </div>

      <RaceScene carA={duel.carA} carB={duel.carB} seed={duel.seed} tMs={elapsed} running={frozen == null} speed={DUEL_SPEED} />

      {finished ? (
        <div className="duel-result pop-in" aria-live="polite">
          <p className="duel-result-title">
            {youWon ? `Your ${mine.name} beat the champion` : `The champion ${rival.name} won this one`}
            {upset && <span className="race-upset">Upset</span>}
          </p>
          <p className="muted small">{youWon ? 'Nicely done. Run it again for a fresh race.' : 'A rematch gives a fresh race, and more honey this week raises your league.'}</p>
          <button type="button" className="btn btn-primary" onClick={() => restart(round + 1)}>
            Rematch
          </button>
        </div>
      ) : (
        <p className="muted small race-tip">Tap the picture to change the camera.</p>
      )}

      {owned.length > 1 && (
        <div className="field">
          <label htmlFor="gf-mine">Your car</label>
          <select
            id="gf-mine"
            value={mine.id}
            onChange={(e) => {
              setPick(e.target.value);
              restart(0);
            }}
          >
            {owned.map((g) => (
              <option key={g.car.id} value={g.car.id}>
                {g.car.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </section>
  );
}
