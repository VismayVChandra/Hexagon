import { CARS_AZ, TIERS, type Car } from '../data/cars';

/** Lower case, accents dropped, and only letters and digits kept, so "Huracán", "huracan" and "HURACAN" are the same. */
const squash = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** The words typed (split on spaces), each tidied the same way. Punctuation inside a word is ignored, so "t.50" is "t50". */
const words = (s: string) => s.split(/\s+/).map(squash).filter(Boolean);

/** What each car can be found by: its brand, model, tier name (for example "hypercars") and body style (for example "suv"). */
const HAYSTACK = new Map<string, string>(CARS_AZ.map((c) => [c.id, squash(`${c.brand} ${c.model} ${TIERS[c.tier - 1].name} ${c.style}`)]));

/**
 * The cars that match what someone typed, brand A to Z. Every word typed has to be found somewhere in the car, in any order, so
 * "jesko", "koenig jesko", "bmw x5", "mclaren 720" and "hypercar" all work. Nothing typed returns an empty list.
 */
export function searchCars(query: string, pool: readonly Car[] = CARS_AZ): Car[] {
  const tokens = words(query);
  if (tokens.length === 0) return [];
  return pool.filter((c) => {
    const hay = HAYSTACK.get(c.id) ?? squash(`${c.brand} ${c.model}`);
    return tokens.every((t) => hay.includes(t));
  });
}

/** Whether there is anything to search for yet. */
export const isSearching = (query: string) => words(query).length > 0;
