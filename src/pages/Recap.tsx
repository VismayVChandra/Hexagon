import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCloud } from '../cloud/cloud';
import { Bee } from '../components/Bee';
import { Icon } from '../components/Icon';
import { showToast, useNow } from '../hooks/hooks';
import { buildRecap, recapOffer, recapSummary, WEEKDAYS, weekdayOf } from '../lib/recap';
import { shareRecap } from '../lib/recapImage';
import { addDays, dayKey, formatDuration, weekStartKey } from '../lib/time';
import { useStore } from '../store/store';

/** Your week in one screen, and as a picture to share. Shows no subject names. */
export default function Recap() {
  const { data } = useStore();
  const cloud = useCloud();
  const now = useNow(true, 60_000);
  const thisWeek = weekStartKey(dayKey(now));
  const lastWeek = addDays(thisWeek, -7);
  const offer = recapOffer(now);
  const [week, setWeek] = useState<string>(offer?.weekStart ?? thisWeek);
  const [busy, setBusy] = useState(false);

  const r = buildRecap(data.sessions, week, now);
  const sum = recapSummary(r);
  const max = Math.max(1, ...r.perDay);
  const name = data.settings.displayName.trim();
  const code = cloud.profile?.friendCode;
  const link = `${location.origin}${location.pathname}${code ? `#/friends?code=${code}` : ''}`;

  async function share() {
    setBusy(true);
    try {
      const how = await shareRecap(r, name, link);
      if (how === 'saved') showToast('Saved as a picture. The text is copied too.', 'success');
    } catch {
      showToast('Couldn’t make the picture on this device.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page recap-page">
      <header className="page-head gr-head">
        <Link to="/progress" className="icon-btn" aria-label="Back to Progress">
          <Icon name="chevron" className="flip-x" />
        </Link>
        <div>
          <p className="eyebrow">{sum.range}</p>
          <h1 className="page-title">Weekly recap</h1>
        </div>
      </header>

      <div role="radiogroup" aria-label="Week" className="segmented segmented-sm">
        {[
          { id: lastWeek, label: 'Last week' },
          { id: thisWeek, label: 'This week' },
        ].map((w) => (
          <button key={w.id} type="button" role="radio" aria-checked={week === w.id} className={`segment${week === w.id ? ' is-on' : ''}`} onClick={() => setWeek(w.id)}>
            {w.label}
          </button>
        ))}
      </div>

      <section className="card recap-card" aria-label="Your week">
        <div className="recap-hero">
          <Bee pose={r.recordWeek ? 'celebrating' : r.focusMs === 0 ? 'sleepy' : 'cheering'} size={78} />
          <div>
            <p className="recap-big num">{sum.big}</p>
            <p className="muted">{r.inProgress ? 'focused so far this week' : 'focused this week'}</p>
          </div>
        </div>
        <p className="recap-headline">{r.headline}</p>

        <div className="recap-bars" role="img" aria-label={`Study time by day: ${r.perDay.map((ms, i) => `${WEEKDAYS[i]} ${formatDuration(ms)}`).join(', ')}`}>
          {r.perDay.map((ms, i) => (
            <div key={WEEKDAYS[i]} className="recap-bar">
              <span className="recap-bar-fill" style={{ height: `${ms === 0 ? 4 : Math.max(10, (ms / max) * 100)}%` }} data-zero={ms === 0 || undefined} />
              <span className="small muted">{WEEKDAYS[i][0]}</span>
            </div>
          ))}
        </div>

        <ul className="recap-stats">
          {sum.stats.map((s) => (
            <li key={s.label}>
              <strong className="num">{s.value}</strong>
              <span className="muted small">{s.label}</span>
            </li>
          ))}
        </ul>

        {r.focusMs > 0 && (
          <ul className="facts">
            {r.bestDay && (
              <li>
                <span>
                  Best day: <strong>{weekdayOf(r.bestDay.day, r.weekStart)}</strong>, {formatDuration(r.bestDay.ms)}
                </span>
              </li>
            )}
            {r.bestPart && (
              <li>
                <span>
                  You studied most in the <strong>{r.bestPart.label.toLowerCase()}</strong>
                </span>
              </li>
            )}
            <li>
              <span>
                {r.sessions} {r.sessions === 1 ? 'session' : 'sessions'}, longest {formatDuration(r.longestMs)}
              </span>
            </li>
            {r.changePct != null && (
              <li>
                <span>{r.changePct === 0 ? 'The same as the week before' : `${r.changePct > 0 ? 'Up' : 'Down'} ${Math.abs(r.changePct)}% on the week before`}</span>
              </li>
            )}
          </ul>
        )}
      </section>

      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void share()} disabled={busy}>
        <Icon name="share" size={18} /> {busy ? 'Making your picture…' : 'Share my week'}
      </button>
      <p className="muted small recap-note">The picture shows your time, honey cells and best day. Never your subjects. {code ? 'It comes with your invite link, so a friend who joins through it earns you both honey.' : ''}</p>
    </div>
  );
}
