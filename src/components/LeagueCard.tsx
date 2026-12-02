import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { useNow } from '../hooks/hooks';
import { daysLeftInWeek, leagueFor, weekCells } from '../lib/league';
import { dayKey, weekStartKey } from '../lib/time';
import { useStore } from '../store/store';

/** The Home card for the weekly league: this week's tier and how far the next one is. */
export function LeagueCard() {
  const { data } = useStore();
  const now = useNow(true, 60_000);
  const cells = weekCells(data.sessions, weekStartKey(dayKey(now)));
  const { league, next, progress, toNext } = leagueFor(cells);
  const left = daysLeftInWeek(now);
  // Nothing to show a brand-new student: the league appears once they have filled a cell of their own.
  if (!data.sessions.some((s) => !s.manual && !s.demo)) return null;
  return (
    <Link to="/league" className="card league-card" aria-label={`Weekly league: ${league.name}, ${cells} cells this week. Open.`}>
      <span className="league-text">
        <span className="eyebrow">This week’s league</span>
        <strong>
          {league.name}{' '}
          <span className="muted small">
            · {cells} {cells === 1 ? 'cell' : 'cells'}
          </span>
        </strong>
        <span className="bar league-bar" aria-hidden="true">
          <span className="bar-fill" style={{ width: `${Math.round(progress * 100)}%`, background: 'var(--honey)' }} />
        </span>
        <span className="muted small">
          {next ? `${toNext} more for ${next.name}` : 'You’re at the top'} · {left} {left === 1 ? 'day' : 'days'} left
        </span>
      </span>
      <Icon name="chevron" size={20} />
    </Link>
  );
}
