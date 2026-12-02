import { useEffect, useRef, useState } from 'react';
import { holdProgress } from '../lib/holdFill';
import { haptic } from '../hooks/hooks';
import { Burst } from './Burst';

const HEX = '50,3 92,27 92,73 50,97 8,73 8,27';

/**
 * A honey cell you fill by holding it, as a taste of what studying does: five real minutes fill one. Let go early and it drains,
 * so it takes a real hold. Works with a finger, a mouse or the Space and Enter keys.
 */
export function HoldCell({ onDone, haptics = true }: { onDone: () => void; haptics?: boolean }) {
  const [p, setP] = useState(0);
  const [done, setDone] = useState(false);
  const pressed = useRef(false);
  const raf = useRef<number | undefined>(undefined);
  const last = useRef(0);
  const fired = useRef(false);

  const prog = useRef(0);

  useEffect(() => {
    const tick = (t: number) => {
      const dt = last.current ? Math.min(250, t - last.current) : 16;
      last.current = t;
      if (!fired.current) {
        prog.current = holdProgress(prog.current, dt, pressed.current);
        setP(prog.current);
        if (prog.current >= 1) {
          fired.current = true;
          setDone(true);
          haptic('success', haptics);
          onDone();
        }
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const down = () => {
    pressed.current = true;
    if (!fired.current) haptic('press', haptics);
  };
  const up = () => {
    pressed.current = false;
  };

  return (
    <button
      type="button"
      className={`hold-cell${done ? ' is-done' : ''}`}
      aria-label={done ? 'Your first honey cell is filled' : 'Press and hold to fill your first honey cell'}
      onPointerDown={down}
      onPointerUp={up}
      onPointerLeave={up}
      onPointerCancel={up}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && down()}
      onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && up()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg viewBox="0 0 100 100" width="170" height="170" aria-hidden="true">
        <polygon points={HEX} className="hold-cell-bg" />
        <polygon points={HEX} className="hold-cell-fill" style={{ clipPath: `inset(${(1 - p) * 100}% 0 0 0)` }} />
        <polygon points={HEX} className="hold-cell-edge" />
      </svg>
      {done && <Burst count={22} />}
      <span className="hold-cell-label" aria-hidden="true">
        {done ? '+1 cell' : p > 0.05 ? 'Keep holding…' : 'Hold me'}
      </span>
      <span className="sr-only" role="status">
        {done ? 'Filled' : `${Math.round(p * 100)} percent`}
      </span>
    </button>
  );
}

