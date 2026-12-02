import type { Car } from '../data/cars';

/**
 * A friend duel: one of your cars against one of a friend's. The result must be the same for both of you, so nothing about it may depend on
 * who is looking: the cars are put in a fixed order (by id), and the race is seeded from the day and the two cars. Two friends who open
 * the same pairing on the same day watch the same race, and "Rematch" moves on to the next one.
 */

/** The duel plays faster than a study race, so a Grand Prix is over in under a minute. */
export const DUEL_SPEED = 3;

export interface DuelSetup {
  /** The two cars, in the fixed order the race engine uses. */
  carA: Car;
  carB: Car;
  seed: string;
  /** Whether your car is `carA` (otherwise it is `carB`). */
  mineIsA: boolean;
}

export function duelSetup(day: string, mine: Car, theirs: Car, round = 0): DuelSetup {
  const mineIsA = mine.id <= theirs.id;
  const [carA, carB] = mineIsA ? [mine, theirs] : [theirs, mine];
  return { carA, carB, seed: `duel:${day}:${carA.id}:${carB.id}:${round}`, mineIsA };
}

/** Who won, as seen by you: `winner` is 0 for `carA`, 1 for `carB`. */
export function duelWinner(winner: 0 | 1, mineIsA: boolean): 'you' | 'them' {
  return (winner === 0) === mineIsA ? 'you' : 'them';
}
