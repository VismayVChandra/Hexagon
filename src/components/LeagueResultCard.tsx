import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCloud } from '../cloud/cloud';
import { Bee, type BeePose } from './Bee';
import { resultMessage } from '../lib/division';

const SEEN_KEY = 'hexagon.league.seen';

function seenWeek(): string {
  try {
    return localStorage.getItem(SEEN_KEY) ?? '';
  } catch {
    return '';
  }
}

const POSE: Record<'up' | 'stay' | 'down', BeePose> = { up: 'celebrating', stay: 'cheering', down: 'sad' };

/** Tells someone how last week went in the class league (moved up, stayed, or dropped), once, until they dismiss it. */
export function LeagueResultCard() {
  const { league } = useCloud();
  const [seen, setSeen] = useState(seenWeek);
  const onLeaguePage = useLocation().pathname === '/league';
  const last = league?.joined ? league.last : null;
  if (!last || last.week <= seen) return null;
  const msg = resultMessage(last);

  function dismiss() {
    if (!last) return;
    try {
      localStorage.setItem(SEEN_KEY, last.week);
    } catch {
      /* optional */
    }
    setSeen(last.week);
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
          <button type="button" className="btn btn-primary btn-sm" onClick={dismiss}>
            {last.result === 'up' ? 'Nice!' : 'Got it'}
          </button>
          {!onLeaguePage && (
            <Link to="/league" className="btn btn-quiet btn-sm" onClick={dismiss}>
              See my group
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
