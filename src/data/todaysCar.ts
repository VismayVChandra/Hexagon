import { CAR_STORIES, type CarStory } from './carStories';
import { carById, type Car } from './cars';
import { carIdOfDay } from '../lib/carOfDay';

/** Cars that have a story, and so can be the Car of the day. */
const POOL = Object.keys(CAR_STORIES).filter((id) => !!carById(id));

export interface CarWithStory {
  car: Car;
  story: CarStory;
}

/** The story for one car, if it has one. */
export function storyFor(id: string | undefined): CarWithStory | undefined {
  const car = carById(id);
  const story = id ? CAR_STORIES[id] : undefined;
  return car && story ? { car, story } : undefined;
}

/** The Car of the day for a YYYY-MM-DD day. */
export function carOfTheDay(day: string): CarWithStory | undefined {
  return storyFor(carIdOfDay(day, POOL));
}
