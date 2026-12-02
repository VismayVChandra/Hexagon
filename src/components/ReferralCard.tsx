import { useEffect, useState } from 'react';
import { Burst } from './Burst';
import { Icon } from './Icon';
import { loadReferrals } from '../cloud/cloud';
import type { Referral } from '../cloud/types';
import { showToast } from '../hooks/hooks';
import { REFERRAL_MAX, REFERRAL_REWARD, isReferralKey, referralKey } from '../lib/quests';
import { claimReferral, useStore } from '../store/store';

/**
 * Invite a classmate: when someone new joins through your invite link, you both get spare honey for the shop (first five friends).
 * This shows the invites that have worked, each with a Collect button, and the way to send your link.
 */
export function ReferralCard({ onShare }: { onShare: () => void }) {
  const { data } = useStore();
  const [refs, setRefs] = useState<Referral[]>([]);
  const [burst, setBurst] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadReferrals()
      .then((r) => !cancelled && setRefs(r))
      .catch(() => undefined); // an older database just shows the invite button
    return () => {
      cancelled = true;
    };
  }, [data.shop.claimed.length]);

  const collected = data.shop.claimed.filter(isReferralKey).length;

  function collect(id: string) {
    const r = claimReferral(id);
    if (!r.ok) return showToast(r.error, 'error');
    setBurst(id);
    window.setTimeout(() => setBurst((b) => (b === id ? null : b)), 1100);
    showToast(`+${r.value} spare honey`, 'success');
  }

  return (
    <section className="card referral-card" aria-labelledby="ref-h">
      <h2 id="ref-h" className="card-title">
        Invite a classmate, get {REFERRAL_REWARD} honey each
      </h2>
      <p className="muted small">
        When someone new joins Hexagon through your invite link, you both get {REFERRAL_REWARD} spare honey for the shop. It works for your first {REFERRAL_MAX} friends ({collected} of {REFERRAL_MAX} collected).
      </p>
      <button type="button" className="btn btn-primary" onClick={onShare}>
        <Icon name="share" size={18} /> Send my invite
      </button>
      {refs.length > 0 && (
        <ul className="referral-list">
          {refs.map((r) => {
            const done = data.shop.claimed.includes(referralKey(r.friendshipId));
            return (
              <li key={r.friendshipId}>
                <span>
                  <strong>{r.friendName}</strong> <span className="muted small">joined through an invite</span>
                </span>
                <span className="referral-claim">
                  {done ? (
                    <span className="muted small">Collected ✓</span>
                  ) : collected >= REFERRAL_MAX ? (
                    <span className="muted small">Limit reached</span>
                  ) : (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => collect(r.friendshipId)}>
                      Collect +{REFERRAL_REWARD}
                    </button>
                  )}
                  {burst === r.friendshipId && <Burst count={14} />}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
