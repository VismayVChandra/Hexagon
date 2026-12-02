import { Suspense, lazy, useMemo } from 'react';
import type { Car } from '../data/cars';
import { LAPS, LAP_S, createRace, isUpset, trackAt, trackPoints, type RaceState } from '../lib/race';
import { Guard, hasWebGL } from './CombView';

// The 3D track carries the three.js library, so it is fetched only when a race is on screen.
const RaceView = lazy(() => import('./RaceView'));

export interface RaceSceneProps {
  carA: Car;
  carB: Car;
  seed: string;
  /** Race clock in ms: the session's running time, or a plain clock on the Race page. */
  tMs: number;
  running: boolean;
  /** Race milliseconds per real millisecond, when the race is sped up (the duel). */
  speed?: number;
}

export const ACCENT = ['#ffd34d', '#58c4aa'];

function ordinal(n: number) {
  return n === 1 ? '1st' : '2nd';
}

/** The scoreboard drawn over the track: Grand Prix and lap, the order with the gap, the score, and a banner for a win. */
function Hud({ cars, s }: { cars: [Car, Car]; s: RaceState }) {
  const lead = s.leader;
  const back = (1 - lead) as 0 | 1;
  const lap = s.cars[lead].lap;
  const gapS = s.gapLaps * LAP_S;
  const won = s.justWon;
  return (
    <>
      <div className="race-top" aria-hidden="true">
        <span className="race-chip">
          Grand Prix {s.gp} · Lap {lap}/{LAPS}
        </span>
        <span className="race-chip race-score">
          <i style={{ background: ACCENT[0] }} /> {s.wins[0]} – {s.wins[1]} <i style={{ background: ACCENT[1] }} />
        </span>
      </div>
      <ol className="race-order" aria-hidden="true">
        <li>
          <b>{ordinal(1)}</b>
          <i style={{ background: ACCENT[lead] }} />
          <span>{cars[lead].model}</span>
        </li>
        <li>
          <b>{ordinal(2)}</b>
          <i style={{ background: ACCENT[back] }} />
          <span>{cars[back].model}</span>
          <em>+{gapS < 10 ? gapS.toFixed(1) : Math.round(gapS)} s</em>
        </li>
      </ol>
      {won != null && (
        <div className="race-win" aria-hidden="true">
          <strong>{cars[won].name} wins!</strong>
          {isUpset(cars[0], cars[1], won) && <span className="race-upset">Upset</span>}
        </div>
      )}
      <p className="sr-only" role="status">
        {`Grand Prix ${s.gp}, lap ${lap} of ${LAPS}. ${cars[lead].name} leads ${cars[back].name}. Score ${s.wins[0]} to ${s.wins[1]}.`}
      </p>
    </>
  );
}

/** A simple top-down version for devices without WebGL. */
function RaceFlat({ cars, s }: { cars: [Car, Car]; s: RaceState }) {
  const pts = useMemo(() => trackPoints(120), []);
  const xs = pts.map((p) => p.x);
  const zs = pts.map((p) => p.z);
  const minX = Math.min(...xs) - 16;
  const minZ = Math.min(...zs) - 16;
  const w = Math.max(...xs) - Math.min(...xs) + 32;
  const h = Math.max(...zs) - Math.min(...zs) + 32;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.z.toFixed(1)}`).join(' ') + ' Z';
  return (
    <svg className="race-flat" viewBox={`${minX} ${minZ} ${w} ${h}`} role="img" aria-label={`${cars[0].name} racing ${cars[1].name}`}>
      <path d={d} fill="none" stroke="#30343b" strokeWidth="12" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#f2c14e" strokeWidth="0.6" strokeDasharray="3 3" />
      {([0, 1] as const).map((i) => {
        const p = trackAt(s.cars[i].dist);
        return <circle key={i} cx={p.x - p.dz * (i ? 2.3 : -2.3)} cy={p.z + p.dx * (i ? 2.3 : -2.3)} r="4" fill={cars[i].color} stroke={ACCENT[i]} strokeWidth="1.6" />;
      })}
    </svg>
  );
}

/** A small top-down race for the workshop screen: two cars from the garage lap while a car is being built. */
export function RaceStrip({ carA, carB, seed, tMs }: { carA: Car; carB: Car; seed: string; tMs: number }) {
  const race = useMemo(() => createRace(seed, carA, carB), [seed, carA, carB]);
  const s = race.at(tMs);
  const cars: [Car, Car] = [carA, carB];
  return (
    <div className="race-strip" role="img" aria-label={`Pit lane: ${carA.name} and ${carB.name} are racing. Score ${s.wins[0]} to ${s.wins[1]}.`}>
      <div className="race-strip-track">
        <RaceFlat cars={cars} s={s} />
      </div>
      <div className="race-strip-info" aria-hidden="true">
        <span className="race-strip-title">Pit lane</span>
        <span>
          <i style={{ background: ACCENT[0] }} /> {carA.model}
        </span>
        <span>
          <i style={{ background: ACCENT[1] }} /> {carB.model}
        </span>
        <b>
          {s.wins[0]} – {s.wins[1]}
        </b>
      </div>
    </div>
  );
}

/** Two cars racing while you study. Falls back to a flat track where 3D isn't available. */
export function RaceScene({ carA, carB, seed, tMs, running, speed }: RaceSceneProps) {
  const race = useMemo(() => createRace(seed, carA, carB), [seed, carA, carB]);
  const s = race.at(tMs);
  const cars: [Car, Car] = [carA, carB];
  const flat = (
    <div className="race-3d race-3d-flat">
      <RaceFlat cars={cars} s={s} />
      <Hud cars={cars} s={s} />
    </div>
  );
  if (!hasWebGL()) return flat;
  return (
    <div className="race-scene">
      <Guard fallback={flat}>
        <Suspense fallback={<div className="race-3d" aria-hidden="true" />}>
          <RaceView carA={carA} carB={carB} seed={seed} tMs={tMs} running={running} speed={speed} />
        </Suspense>
      </Guard>
      <Hud cars={cars} s={s} />
    </div>
  );
}
