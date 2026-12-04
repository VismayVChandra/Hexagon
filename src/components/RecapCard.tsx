import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { useNow } from '../hooks/hooks';
import { buildRecap, recapOffer } from '../lib/recap';
import { formatDuration } from '../lib/time';
import { useStore } from '../store/store';

/** Home card, Sunday evening to Tuesday: "Your week in review". Only when there was a week to look back on. */
export function RecapCard() {
  const { data } = useStore();
  const now = useNow(true, 60_000);
  const offer = recapOffer(now);
  if (!offer) return null;
  const r = buildRecap(data.sessions, offer.weekStart, now);
  if (r.focusMs === 0) return null;
  return (
    <Link to="/recap" className="card league-card recap-home" aria-label={`${offer.label} in review: ${formatDuration(r.focusMs)} focused. Open the recap.`}>
      <span className="league-text">
        <span className="eyebrow">{offer.label} in review</span>
        <strong>{formatDuration(r.focusMs)} focused · {r.cells} honey {r.cells === 1 ? 'cell' : 'cells'}</strong>
        <span className="muted small">{r.headline.replace(/[.!]+$/, '')}. See it and share it.</span>
      </span>
      <Icon name="chevron" size={20} />
    </Link>
  );
}
