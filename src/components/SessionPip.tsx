import { useEffect, useRef, useState } from 'react';
import { Bee } from './Bee';
import { sessionPip, type PipLine, type SessionMoment } from '../lib/pip';

const SHOW_MS = 6500;

/**
 * Pip inside the timer. A small bee and a short line, only at the moments that matter: the send-off, the first honey cell, the golden
 * cell, halfway, the last minutes, a break, the daily goal. It sits at the top and never blocks the timer or the buttons, and it
 * says nothing in between so the screen stays calm. It follows the Pip switch in Settings.
 */
export function SessionPip({ moment, name, goalMs, enabled }: { moment: SessionMoment; name: string; goalMs: number; enabled: boolean }) {
  const prev = useRef<SessionMoment | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const [line, setLine] = useState<PipLine | null>(null);

  const { studiedMs, phase, block, progress, phaseLengthMs, phaseRemainingMs, todayMs } = moment;
  useEffect(() => {
    const cur: SessionMoment = { studiedMs, phase, block, progress, phaseLengthMs, phaseRemainingMs, todayMs };
    const said = enabled ? sessionPip(prev.current, cur, name, goalMs) : null;
    prev.current = cur;
    if (!said) return;
    setLine(said);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLine(null), SHOW_MS);
  }, [studiedMs, phase, block, progress, phaseLengthMs, phaseRemainingMs, todayMs, enabled, name, goalMs]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!line) return null;
  return (
    <div className="pip-session pop-in" role="status" aria-live="polite">
      <Bee pose={line.pose} size={44} />
      <p>{line.text}</p>
    </div>
  );
}
