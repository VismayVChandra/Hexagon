import { Link, useNavigate } from 'react-router-dom';
import { Bee } from './Bee';
import { FIRST_SESSION_MIN } from '../lib/setup';

/**
 * What someone sees on Home before they have done anything: one clear thing to do. Tapping the button asks for a name and what they're
 * studying (two quick questions), then starts a five-minute session straight away, so the first honey cell is five minutes away.
 */
export function FirstRunHero() {
  const navigate = useNavigate();
  return (
    <section className="card first-run" aria-labelledby="fr-hero-h">
      <div className="first-run-pip pip-float">
        <Bee pose="waving" size={110} />
      </div>
      <h2 id="fr-hero-h" className="first-run-title">
        Fill your first honey cell
      </h2>
      <p className="muted first-run-sub">{FIRST_SESSION_MIN} focused minutes is all it takes. Every cell you fill grows your hive.</p>
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/welcome', { state: { from: '/', quick: true } })}>
        Start my first {FIRST_SESSION_MIN} minutes
      </button>
      <p className="small first-run-aside">
        Already have an account? <Link to="/friends">Sign in</Link>
      </p>
    </section>
  );
}
