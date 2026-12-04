import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store/store';
import { carById } from '../data/cars';
import { setupFor } from '../lib/setup';
import { isOnboarded } from '../lib/onboarding';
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
  const loc = useLocation();
  const from = loc.pathname === '/' ? 'home' : 'exams'; // remembered so we know where sessions are started from
  return (subject: Subject) => navigate(`/study?subject=${encodeURIComponent(subject.id)}&from=${from}`);
}

/**
 * The app is open to look around from the very first launch. The welcome (a name, subjects, a goal and sign-in) appears the first time
 * someone tries to use something. Call the returned function before doing it: it returns true when they have already been through the
 * welcome, and otherwise sends them there (and back to this page afterwards) and returns false.
 */
export function useWelcomeGate() {
  const { data } = useStore();
  const navigate = useNavigate();
  const loc = useLocation();
  const done = isOnboarded(data);
  const from = `${loc.pathname}${loc.search}`;
  return useCallback(() => {
    if (done) return true;
    navigate('/welcome', { state: { from } });
    return false;
  }, [done, navigate, from]);
}
