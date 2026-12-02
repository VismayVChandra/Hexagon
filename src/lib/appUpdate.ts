import { useSyncExternalStore } from 'react';

/**
 * "A new version is ready". The service worker takes over by itself when a new version is published, but a screen that is already open
 * keeps running the old code until it is reloaded. This tells the person, and asks the browser now and then whether there is something new.
 */

let ready = false;
const listeners = new Set<() => void>();

export const updateReady = () => ready;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** True once a newer version has taken over from the one that is running. */
export const useUpdateReady = (): boolean => useSyncExternalStore(subscribe, updateReady, updateReady);

export function markUpdateReady() {
  if (ready) return;
  ready = true;
  listeners.forEach((l) => l());
}

/** How often an open app asks whether a newer version exists. */
export const UPDATE_CHECK_MS = 30 * 60_000;

/** Start watching. Call once, with the page's service worker container and registration. */
export function watchForUpdates(container: ServiceWorkerContainer, reg: ServiceWorkerRegistration) {
  // The very first install also changes the controller; only a change from one version to another is news.
  let controlled = !!container.controller;
  container.addEventListener('controllerchange', () => {
    if (controlled) markUpdateReady();
    controlled = true;
  });
  const check = () => void reg.update().catch(() => undefined);
  window.setInterval(check, UPDATE_CHECK_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}
