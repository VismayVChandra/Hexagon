import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { carById, type Car } from '../data/cars';
import { Icon } from '../components/Icon';
import { RaceScene } from '../components/RaceScene';
import { useNow } from '../hooks/hooks';
import { useStore } from '../store/store';

/** Pick two of the cars you have built and watch them race any time, for fun. Studying with the Race scene runs the same race off the timer. */
export default function Race() {
  const { data } = useStore();
  const owned = useMemo(
    () =>
      [...data.garage]
        .sort((a, b) => b.at - a.at)
        .map((g) => carById(g.carId))
        .filter((c): c is Car => !!c),
    [data.garage],
  );
  const [aId, setA] = useState<string | undefined>(undefined);
  const [bId, setB] = useState<string | undefined>(undefined);
  const [round, setRound] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const now = useNow(owned.length >= 2, 250);

  const carA = owned.find((c) => c.id === aId) ?? owned[0];
  const carB = owned.find((c) => c.id === bId && c.id !== carA?.id) ?? owned.find((c) => c.id !== carA?.id);

  function again() {
    setRound((r) => r + 1);
    setStartedAt(Date.now());
  }

  return (
    <div className="page race-page">
      <header className="page-head gr-head">
        <Link to="/garage" className="icon-btn" aria-label="Back to Garage">
          <Icon name="chevron" className="flip-x" />
        </Link>
        <div>
          <h1 className="page-title">Race</h1>
          <p className="page-sub">Your cars, five laps at a time</p>
        </div>
      </header>

      {!carA || !carB ? (
        <section className="card">
          <h2 className="card-title">Two cars to race</h2>
          <p className="muted">
            Finish building {owned.length === 0 ? 'two cars' : 'one more car'} by studying, then pick any two from your garage and watch them go.
          </p>
          <Link to="/study" className="btn btn-primary">
            Start a build
          </Link>
        </section>
      ) : (
        <>
          <RaceScene carA={carA} carB={carB} seed={`exh-${round}-${carA.id}-${carB.id}`} tMs={Math.max(0, now - startedAt)} running />
          <p className="muted small race-tip">Tap the picture to change the camera.</p>

          <section className="card race-pick" aria-label="Choose the cars">
            <div className="field">
              <label htmlFor="race-a">
                <span className="race-dot" style={{ background: '#ffd34d' }} /> Car 1
              </label>
              <select
                id="race-a"
                value={carA.id}
                onChange={(e) => {
                  setA(e.target.value);
                  again();
                }}
              >
                {owned
                  .filter((c) => c.id !== carB.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="race-b">
                <span className="race-dot" style={{ background: '#58c4aa' }} /> Car 2
              </label>
              <select
                id="race-b"
                value={carB.id}
                onChange={(e) => {
                  setB(e.target.value);
                  again();
                }}
              >
                {owned
                  .filter((c) => c.id !== carA.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <button type="button" className="btn btn-secondary" onClick={again}>
              New race
            </button>
          </section>

          <p className="muted small">
            To race while you study, choose <strong>Race</strong> under “While you study” when you set up a session.
          </p>
        </>
      )}
    </div>
  );
}
