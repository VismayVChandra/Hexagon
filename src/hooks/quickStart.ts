import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/store';
import { carById } from '../data/cars';
import { setupFor } from '../lib/setup';
import type { SetupMemory, Subject } from '../types';

/** The setup a subject would be offered right now: what it was last studied with, minus a car that is already in the garage. */
export function useSetupFor() {
  const { data } = useStore();
  const collected = new Set(data.garage.map((g) => g.carId));
  // Sample sessions don't count: a visitor who has only seen the demo is still on their first real session.
  const firstSession = !data.sessions.some((s) => !s.demo);
  return (subjectId: string): SetupMemory => setupFor(data.settings.lastSetups, subjectId, data.settings.scene, (id) => !!carById(id) && !collected.has(id), firstSession, (id) => collected.has(id));
}

/**
 * Tapping a subject opens the setup sheet for it (timer type and what to build, pre-filled with how it was last studied).
 * Nothing starts until the student taps Start, because only they know whether they want a stopwatch, a timer or Pomodoro.
 */
export function useOpenSetup() {
  const navigate = useNavigate();
  return (subject: Subject) => navigate(`/study?subject=${encodeURIComponent(subject.id)}`);
}
