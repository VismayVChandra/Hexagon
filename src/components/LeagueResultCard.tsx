import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCloud } from '../cloud/cloud';
import { Bee, type BeePose } from './Bee';
import { showToast } from '../hooks/hooks';
import { resultMessage } from '../lib/division';
import { LEAGUE_REWARD, leagueKey } from '../lib/quests';
import { claimLeaguePromotion, useStore } from '../store/store';

const SEEN_KEY = 'hexagon.league.seen';

/** The last week whose league result has been dismissed on this device. */
export function seenWeek(): string {
  try {
    return localStorage.getItem(SEEN_KEY) ?? '';
  } catch {
    return '';
  }
}

const POSE: Record<'up' | 'stay' | 'down', BeePose> = { up: 'celebrating', stay: 'cheering', down: 'sad' };

/** Tells someone how last week went in the class league (moved up, stayed, or dropped), once, until they dismiss it. Moving up pays honey. */
export function LeagueResultCard() {
  const { league } = useCloud();
  const { data } = useStore();
  const [seen, setSeen] = useState(seenWeek);
  const onLeaguePage = useLocation().pathname === '/league';
  const last = league?.joined ? league.last : null;
  if (!last || last.week <= seen) return null;
  const msg = resultMessage(last);
  const reward = last.result === 'up';
  const collected = data.shop.claimed.includes(leagueKey(last.week));

  function dismiss() {
    if (!last) return;
    try {
      localStorage.setItem(SEEN_KEY, last.week);
    } catch {
      /* optional */
    }
    setSeen(last.week);
  }
  function collect() {
    if (!last) return;
    const r = claimLeaguePromotion(last.week);
    if (r.ok) showToast(`+${r.value} honey for moving up`, 'success');
  }

  return (
    <section className={`card league-result is-${last.result}`} aria-label="Last week in the class league">
      <div className="league-result-pip pip-float">
        <Bee pose={POSE[last.result]} size={72} />
      </div>
      <div className="league-result-text">
        <h2 className="league-result-title">{msg.title}</h2>
        <p className="muted">{msg.body}</p>
        <div className="division-actions">
          {reward && !collected && (
            <button type="button" className="btn btn-primary btn-sm" onClick={collect}>
              Collect {LEAGUE_REWARD} honey
            </button>
          )}
          {reward && collected && <span className="tag tag-honey">+{LEAGUE_REWARD} honey collected</span>}
          {(!reward || collected) && (
            <button type="button" className="btn btn-primary btn-sm" onClick={dismiss}>
              {last.result === 'up' ? 'Nice!' : 'Got it'}
            </button>
          )}
          {!onLeaguePage && (
            // The card stays until the honey is collected, so looking at the group doesn't lose it.
            <Link to="/league" className="btn btn-quiet btn-sm" onClick={() => (!reward || collected) && dismiss()}>
              See my group
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
