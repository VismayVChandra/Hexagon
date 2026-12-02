import { Link } from 'react-router-dom';
import { useLeague } from '../cloud/useLeague';
import { DivisionCard } from '../components/DivisionCard';
import { GrandFinal } from '../components/GrandFinal';
import { LeagueResultCard } from '../components/LeagueResultCard';
import { Icon } from '../components/Icon';
import { EmptyState, FriendAvatar } from '../components/bits';
import { CELL_MS } from '../lib/hive';
import { LEAGUES, daysLeftInWeek, leagueFor, movement, trimHistory, weekHistory } from '../lib/league';
import { HOUR, formatDuration, formatShortDate } from '../lib/time';
import { hashString } from '../lib/id';
import { useNow } from '../hooks/hooks';
import { useStore } from '../store/store';

const cellsLabel = (n: number) => `${n} ${n === 1 ? 'cell' : 'cells'}`;
const hoursLabel = (n: number) => `${n} ${n === 1 ? 'hour' : 'hours'}`;
const daysLabel = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** The weekly league: the honey cells you fill from Monday to Sunday, the tier they earn, and how your friends are doing. */
export default function League() {
  const { data } = useStore();
  const now = useNow(true, 60_000);
  const { live, rows, waiting, mine, weekStart, loading, error, hasFriends } = useLeague();
  const { league, next, progress, toNext } = leagueFor(mine);
  const left = daysLeftInWeek(now);
  const history = trimHistory(weekHistory(data.sessions, now, 8));
  const lastWeek = history[1];
  const move = movement(mine, lastWeek.cells);
  const peak = Math.max(1, ...history.map((h) => h.cells));
  const sharing = data.settings.shareShowcase;

  const moveText =
    lastWeek.cells === 0 && mine === 0
      ? `${daysLabel(left)} left this week.`
      : move === 'up'
        ? `Up on last week (${lastWeek.league.name}). ${daysLabel(left)} left.`
        : move === 'down'
          ? `Below last week (${lastWeek.league.name}). ${daysLabel(left)} left to climb back.`
          : `Level with last week (${lastWeek.league.name}). ${daysLabel(left)} left.`;

  return (
    <div className="page league-page">
      <header className="page-head gr-head">
        <Link to="/" className="icon-btn" aria-label="Back to Home">
          <Icon name="chevron" className="flip-x" />
        </Link>
        <div>
          <p className="eyebrow">Week of {formatShortDate(weekStart)}</p>
          <h1 className="page-title">Weekly league</h1>
        </div>
      </header>

      <LeagueResultCard />

      <DivisionCard daysLeft={left} />

      <section className="card league-hero" aria-label="Your week">
        <p className="eyebrow">Your week</p>
        <p className="league-name">{league.name}</p>
        <p className="muted">{league.blurb}</p>
        <p className="league-cells num">{cellsLabel(mine)}</p>
        <div className="bar" aria-hidden="true">
          <div className="bar-fill" style={{ width: `${Math.round(progress * 100)}%`, background: 'var(--honey)' }} />
        </div>
        <p className="muted small">{next ? `${cellsLabel(toNext)} to reach ${next.name}, about ${formatDuration(toNext * CELL_MS)} of focus.` : 'You’ve reached the top league this week.'}</p>
        <p className="small league-move">{moveText}</p>
        <p className="muted small">These are the same honey cells your hive counts: one for every 5 minutes of focus. Typed-in sessions don’t earn any. The league starts again every Monday.</p>
      </section>

      <GrandFinal weekStart={weekStart} leagueId={league.id} leagueName={league.name} />

      <section className="card" aria-labelledby="lb-h">
        <div className="card-head">
          <h2 id="lb-h" className="card-title">
            Friends this week
          </h2>
        </div>
        {loading ? (
          <p className="muted" aria-busy="true">
            Loading the table…
          </p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : !hasFriends ? (
          <EmptyState
            title="No friends to compare with yet"
            body="Add friends and you’ll see who has filled the most honey this week."
            action={
              <Link to="/friends" className="btn btn-secondary">
                Add a friend
              </Link>
            }
          />
        ) : (
          <>
            <ol className="league-board">
              {rows.map((r) => (
                <li key={r.id} className={`league-row${r.me ? ' is-me' : ''}`}>
                  <span className="league-place num">{r.place}</span>
                  <FriendAvatar friend={{ name: r.name, hue: hashString(r.id) % 360 }} size={36} />
                  <span className="league-who">
                    <strong>{r.me && r.name !== 'You' ? `${r.name} (you)` : r.name}</strong>
                    <span className="muted small">{r.league.name}</span>
                  </span>
                  <span className="num league-count">{cellsLabel(r.cells)}</span>
                </li>
              ))}
            </ol>
            {waiting.length > 0 && (
              <p className="hint">
                Not on the table yet: {waiting.join(', ')}. They need to open the latest version of Hexagon once.
              </p>
            )}
            {live && !sharing && <p className="hint">You’ve switched off sharing your hive, so friends can’t see you in their table. You can turn it back on in Settings, under Privacy.</p>}
            {live && rows.length === 1 && waiting.length === 0 && <p className="hint">None of your friends share their hive yet. They’ll appear here once they do.</p>}
          </>
        )}
      </section>

      <section className="card" aria-labelledby="wk-h">
        <h2 id="wk-h" className="card-title">
          Your weeks
        </h2>
        <ul className="league-weeks">
          {history.map((h) => (
            <li key={h.weekStart} className="league-week">
              <span className="small league-week-date">{h.current ? 'This week' : formatShortDate(h.weekStart)}</span>
              <span className="bar league-week-bar" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${Math.round((h.cells / peak) * 100)}%`, background: 'var(--honey)' }} />
              </span>
              <span className="small num league-week-cells">{h.cells}</span>
              <span className="tag tag-honey league-week-tag">{h.league.name}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-labelledby="lad-h">
        <h2 id="lad-h" className="card-title">
          Weekly levels
        </h2>
        <ul className="league-ladder">
          {LEAGUES.map((l) => (
            <li key={l.id} className={l.id === league.id ? 'is-current' : ''}>
              <strong>{l.name}</strong>
              <span className="muted small">{l.cells === 0 ? 'Every week starts here' : `${l.cells} cells · ${hoursLabel(Math.round(((l.cells * CELL_MS) / HOUR) * 10) / 10)}`}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
