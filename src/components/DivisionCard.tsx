import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { joinClassLeague, leaveClassLeague } from '../cloud/cloud';
import { useDivision } from '../cloud/useDivision';
import { FriendAvatar } from './bits';
import { showToast } from '../hooks/hooks';
import { DIVISIONS, GROUP_SIZE, MIN_CELLS_TO_MOVE_UP, divisionAt, ordinal } from '../lib/division';
import { hashString } from '../lib/id';

const cellsLabel = (n: number) => `${n} ${n === 1 ? 'cell' : 'cells'}`;

/** The class league on the League screen: join it, or see your division, your group of up to 20, and who moves up or down on Monday. */
export function DivisionCard({ daysLeft }: { daysLeft: number }) {
  const v = useDivision();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  if (v.kind === 'hidden') return null;

  async function join() {
    setBusy(true);
    const r = await joinClassLeague();
    setBusy(false);
    if (!r.ok) showToast(r.error, 'error');
  }
  async function leave() {
    setBusy(true);
    const r = await leaveClassLeague();
    setBusy(false);
    setAsking(false);
    if (r.ok) showToast('You left the class league and it forgot you.', 'info');
    else showToast(r.error, 'error');
  }

  if (v.kind === 'signed-out') {
    return (
      <section className="card division-card" aria-labelledby="dv-h">
        <p className="eyebrow">Class league</p>
        <h2 id="dv-h" className="division-title">
          Race your class
        </h2>
        <p className="muted">Join a group of up to {GROUP_SIZE} classmates. Fill the most honey in a week and you move up a division. It needs an account, so your place is kept on any phone.</p>
        <Link to="/friends" className="btn btn-primary btn-block">
          Sign in to join
        </Link>
      </section>
    );
  }

  if (v.kind === 'loading') {
    return (
      <section className="card division-card" aria-busy="true" aria-label="Class league">
        <p className="eyebrow">Class league</p>
        <p className="muted">Finding your group…</p>
      </section>
    );
  }

  if (v.kind === 'join') {
    return (
      <section className="card division-card" aria-labelledby="dv-h">
        <p className="eyebrow">Class league</p>
        <h2 id="dv-h" className="division-title">
          Race your class
        </h2>
        <p className="muted">
          You’re put in a group of up to {GROUP_SIZE} in the first division, Pollen. Each week, the top quarter move up a division and the bottom quarter move down. Everyone starts again on Monday.
        </p>
        <p className="small muted">The people in your group see your name and the honey cells you fill that week. Nothing about what you study. You can leave any time and it’s all deleted.</p>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void join()} disabled={busy}>
          {busy ? 'Joining…' : 'Join the class league'}
        </button>
      </section>
    );
  }

  const { division, next } = v;

  if (v.kind === 'pending') {
    return (
      <section className="card division-card" aria-labelledby="dv-h">
        <p className="eyebrow">Class league</p>
        <h2 id="dv-h" className="division-title">
          {division.name}
        </h2>
        <p className="muted">Last week’s results are still being counted. Your group for this week will appear here in a little while, and the honey you’ve filled so far counts.</p>
      </section>
    );
  }

  const me = v.me;
  const size = v.rows.length;
  const placeLine = me ? `${ordinal(me.place)} of ${size}` : '';
  const zoneLine =
    !me || size < 3
      ? ''
      : me.zone === 'up'
        ? `In the promotion zone. Stay there and you move up to ${next?.name ?? 'the next division'} on Monday.`
        : me.zone === 'down'
          ? 'In the demotion zone. Fill a few more cells to climb out of it.'
          : v.toPromotion > 0 && next
            ? `${cellsLabel(v.toPromotion)} more to reach the promotion zone.`
            : 'Safe this week.';
  const firstDown = v.rows.findIndex((r) => r.zone === 'down');

  return (
    <section className="card division-card" aria-labelledby="dv-h">
      <p className="eyebrow">Class league</p>
      <h2 id="dv-h" className="division-title">
        {division.name}
      </h2>
      <p className="muted">{division.blurb}</p>
      {me && (
        <p className="division-place num" aria-live="polite">
          {placeLine}
        </p>
      )}
      {zoneLine && <p className={`division-zone is-${me?.zone ?? 'safe'}`}>{zoneLine}</p>}
      <p className="muted small">
        {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left. The week closes on Sunday night and moves happen on Monday.
      </p>

      <ol className="league-board division-board" aria-label={`${division.name} group this week`}>
        {v.rows.map((r, i) => (
          <Fragment key={r.id}>
            {i === 0 && v.movers > 0 && next && (
              <li className="zone-label zone-label-up" aria-hidden="true">
                Moving up to {next.name} · top {v.movers}
              </li>
            )}
            {i === firstDown && firstDown > 0 && (
              <li className="zone-label zone-label-down" aria-hidden="true">
                Moving down · bottom {v.movers}
              </li>
            )}
            <li className={`league-row zone-${r.zone}${r.me ? ' is-me' : ''}`}>
              <span className="league-place num">{r.place}</span>
              <FriendAvatar friend={{ name: r.name || '?', hue: hashString(r.id) % 360 }} size={36} />
              <span className="league-who">
                <strong>{r.me ? `${r.name} (you)` : r.name}</strong>
                {r.zone !== 'safe' && <span className={`small zone-note is-${r.zone}`}>{r.zone === 'up' ? 'Moving up' : 'Moving down'}</span>}
              </span>
              <span className="num league-count">{cellsLabel(r.cells)}</span>
            </li>
          </Fragment>
        ))}
      </ol>

      {size < 3 ? (
        <p className="hint">Nobody moves in a group of fewer than 3. More classmates join as they open the app, so check back later this week.</p>
      ) : (
        <p className="hint">
          {next ? `The top ${v.movers} move up to ${next.name} with at least ${MIN_CELLS_TO_MOVE_UP} cells (${MIN_CELLS_TO_MOVE_UP * 5} minutes). ` : 'You’re in the top division, so the only way is to stay. '}
          {division.id === 'pollen' ? 'Nobody drops below Pollen.' : `The bottom ${v.movers} move down to ${divisionAt(DIVISIONS.indexOf(division) - 1).name}.`}
        </p>
      )}

      {asking ? (
        <div className="division-leave">
          <p className="small">Leave the class league? Your name and honey are deleted from it, and you start in Pollen if you ever come back.</p>
          <div className="division-actions">
            <button type="button" className="btn btn-danger btn-sm" onClick={() => void leave()} disabled={busy}>
              Leave
            </button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setAsking(false)}>
              Stay
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-quiet btn-sm division-leave-link" onClick={() => setAsking(true)}>
          Leave the class league
        </button>
      )}
    </section>
  );
}
