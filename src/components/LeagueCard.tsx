import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { useNow } from '../hooks/hooks';
import { useDivision } from '../cloud/useDivision';
import { ordinal } from '../lib/division';
import { daysLeftInWeek, leagueFor, weekCells } from '../lib/league';
import { dayKey, weekStartKey } from '../lib/time';
import { useStore } from '../store/store';

/** The weekly league card (in Together): this week's tier and how far the next one is, or the class league place. */
export function LeagueCard() {
  const { data } = useStore();
  const now = useNow(true, 60_000);
  const cells = weekCells(data.sessions, weekStartKey(dayKey(now)));
  const { league, next, progress, toNext } = leagueFor(cells);
  const left = daysLeftInWeek(now);
  const dv = useDivision(false);
  // A brand-new student has no standing yet, so they get a plain way into the league page instead.
  if (!data.sessions.some((s) => !s.manual && !s.demo)) {
    return (
      <Link to="/league" className="card league-card" aria-label="Weekly league. See who has filled the most honey this week.">
        <span className="league-text">
          <span className="eyebrow">Weekly league</span>
          <strong>Who filled the most honey this week?</strong>
        </span>
        <Icon name="chevron" size={20} />
      </Link>
    );
  }
  // Someone in the class league sees their division and place; everyone else sees their own week.
  if (dv.kind === 'group' && dv.me) {
    const zone = dv.rows.length < 3 ? '' : dv.me.zone === 'up' ? 'Moving up' : dv.me.zone === 'down' ? 'In the demotion zone' : dv.toPromotion > 0 ? `${dv.toPromotion} more for the promotion zone` : 'Safe this week';
    return (
      <Link to="/league" className="card league-card" aria-label={`Class league: ${dv.division.name}, ${ordinal(dv.me.place)} of ${dv.rows.length}. Open.`}>
        <span className="league-text">
          <span className="eyebrow">{dv.division.name} league</span>
          <strong>
            {ordinal(dv.me.place)} of {dv.rows.length}{' '}
            <span className={`muted small zone-note is-${dv.rows.length < 3 ? 'safe' : dv.me.zone}`}>· {dv.me.cells} {dv.me.cells === 1 ? 'cell' : 'cells'}</span>
          </strong>
          <span className="muted small">
            {zone ? `${zone} · ` : ''}
            {left} {left === 1 ? 'day' : 'days'} left
          </span>
        </span>
        <Icon name="chevron" size={20} />
      </Link>
    );
  }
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
