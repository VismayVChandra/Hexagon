import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { FriendAvatar } from './bits';
import { seenWeek } from './LeagueResultCard';
import { useNow } from '../hooks/hooks';
import { useCloud } from '../cloud/cloud';
import { useDivision } from '../cloud/useDivision';
import { useFriendRows } from '../cloud/useFriendRows';
import { ordinal } from '../lib/division';
import { isOnboarded } from '../lib/onboarding';
import { useStore } from '../store/store';

/**
 * Home: everyone else in one small section. Who's studying right now, and (only if you've joined the class league) your league and place.
 * The full league, results and friends live in Together (the Friends tab).
 */
export function HomeTogether() {
  const { data } = useStore();
  const now = useNow(true, 30_000);
  const { live, rows } = useFriendRows(now);
  const dv = useDivision(false);
  const { league } = useCloud();
  if (!isOnboarded(data)) return null;

  const around = rows.filter((r) => r.state === 'studying' || r.state === 'online');
  const nStudying = around.filter((r) => r.state === 'studying').length;
  const inLeague = dv.kind === 'group' && dv.me;
  const resultReady = !!(league?.joined && league.last && league.last.week > seenWeek());

  return (
    <section className="card together" aria-labelledby="tg-h">
      <div className="card-head">
        <h2 id="tg-h" className="card-title">
          Together
        </h2>
        <Link to="/friends" className="link-btn">
          Open
        </Link>
      </div>

      <Link to="/friends" className="together-row">
        {around.length > 0 ? (
          <span className="strip-avatars" aria-hidden="true">
            {around.slice(0, 3).map((r) => (
              <FriendAvatar key={r.removeId} friend={r} size={32} />
            ))}
          </span>
        ) : (
          <span className="together-icon" aria-hidden="true">
            <Icon name="users" size={18} />
          </span>
        )}
        <span className="strip-text">
          {rows.length === 0 ? (
            <>
              <strong>Study is better together</strong>
              <span className="muted small">Add a friend to see when they’re focusing. No chat, no pressure.</span>
            </>
          ) : around.length === 0 ? (
            <>
              <strong>Nobody’s around right now</strong>
              <span className="muted small">A quiet moment of your own.</span>
            </>
          ) : (
            <>
              <strong>{nStudying > 0 ? `${nStudying} ${nStudying === 1 ? 'friend' : 'friends'} studying now` : `${around.length} ${around.length === 1 ? 'friend' : 'friends'} around`}</strong>
              <span className="muted small strip-live">
                <span className="live-dot" aria-hidden="true" />
                Quietly, together{live ? '' : ' · demo'}
              </span>
            </>
          )}
        </span>
        <Icon name="chevron" size={18} className="strip-go" />
      </Link>

      {inLeague && dv.me && (
        <Link to="/league" className="together-row" aria-label={`Class league: ${dv.division.name}, ${ordinal(dv.me.place)} of ${dv.rows.length}. Open.`}>
          <span className="together-icon" aria-hidden="true">
            <Icon name="flag" size={18} />
          </span>
          <span className="strip-text">
            <strong>
              {dv.division.name} league · {ordinal(dv.me.place)} of {dv.rows.length}
            </strong>
            {resultReady && <span className="muted small">Last week’s result is ready</span>}
          </span>
          <Icon name="chevron" size={18} className="strip-go" />
        </Link>
      )}
    </section>
  );
}
