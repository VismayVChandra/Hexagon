const COLORS = ['var(--honey)', 'var(--primary)', 'var(--s3, #4C6FB5)', 'var(--s4, #A0558F)', 'var(--s2, #C9772E)'];

/** A quick burst of little hexagons from the middle of its parent: for a reward, a filled cell, a finished build. Pure CSS, plays once. */
export function Burst({ count = 18 }: { count?: number }) {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.17;
        const dist = 70 + ((i * 37) % 55);
        const style = {
          '--dx': `${Math.round(Math.cos(angle) * dist)}px`,
          '--dy': `${Math.round(Math.sin(angle) * dist - 18)}px`,
          '--rot': `${(i * 67) % 360}deg`,
          '--c': COLORS[i % COLORS.length],
          '--d': `${(i % 5) * 28}ms`,
          '--s': `${0.7 + ((i * 13) % 6) / 10}`,
        } as React.CSSProperties;
        return <i key={i} style={style} />;
      })}
    </span>
  );
}
