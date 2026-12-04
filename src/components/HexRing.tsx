import { Bee, type BeePose } from './Bee';

/** Today's progress as a hexagon outline that fills up, with Pip in the middle. */
export function HexRing({ value, pose, label, size = 112 }: { value: number; pose: BeePose; label: string; size?: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const d = 'M50 5 L91 28.5 L91 79.5 L50 103 L9 79.5 L9 28.5 Z';
  const height = Math.round(size * (120 / 112));
  return (
    <div className="hex-ring" role="img" aria-label={label} style={{ width: size, height }}>
      <svg viewBox="0 0 100 108" width={size} height={height} aria-hidden="true">
        <path d={d} fill="none" strokeWidth="9" strokeLinejoin="round" style={{ stroke: 'var(--sunken)' }} />
        {pct > 0 && <path d={d} fill="none" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" pathLength="100" strokeDasharray={`${pct} 100`} className="hex-ring-fill" />}
      </svg>
      <div className="pip-float">
        <Bee pose={pose} size={Math.round(size * 0.55)} />
      </div>
    </div>
  );
}
