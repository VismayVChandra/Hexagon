import { haptic } from '../hooks/hooks';

/**
 * Touch feel for the whole app, in one place: a soft honey ripple where a finger or mouse lands on anything tappable, and a light buzz on
 * phones that allow it. The ripple is a separate floating circle (not inside the button), so it never changes a layout or clips anything.
 * Nothing runs for people who ask their device to reduce motion.
 */
const TAPPABLE = [
  '.btn',
  '.chip',
  '.segment',
  '.icon-btn',
  '.subject-tile',
  '.nav-link',
  '.nav-study',
  '.ob-car',
  '.pick',
  'a.card',
  '.privacy-pill',
  '.group-row-link',
  '.garage-item',
  '.link-btn',
  '[role="tab"]',
  '[role="radio"]',
  '.pip-btn',
].join(',');

/** True when a press at this element should get feedback (tappable and not disabled). */
export function isTappable(el: Element | null): boolean {
  const hit = el?.closest(TAPPABLE);
  if (!hit) return false;
  return !(hit as HTMLButtonElement).disabled && hit.getAttribute('aria-disabled') !== 'true';
}

let started = false;

/** Start listening. Safe to call more than once. `hapticsOn` is read on every tap so the Settings switch applies straight away. */
export function initTouchFx(hapticsOn: () => boolean): void {
  if (started || typeof document === 'undefined') return;
  started = true;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !isTappable(e.target as Element | null)) return;
      haptic('tap', hapticsOn());
      if (reduce?.matches) return;
      const dot = document.createElement('span');
      dot.className = 'touch-ripple';
      dot.style.left = `${e.clientX}px`;
      dot.style.top = `${e.clientY}px`;
      dot.setAttribute('aria-hidden', 'true');
      dot.addEventListener('animationend', () => dot.remove(), { once: true });
      document.body.appendChild(dot);
      window.setTimeout(() => dot.remove(), 900); // never leave one behind
    },
    { passive: true, capture: true },
  );
}
