import { useEffect, useState } from 'react';
import { updateSettings, useStore } from '../store/store';
import { showToast, useInstall } from '../hooks/hooks';
import { comeBackOffers } from '../lib/comeback';
import { nudgeSupport, notifyPermission, requestNotifyPermission, type NotifyPermission } from '../lib/notify';
import { Icon } from './Icon';

const hourText = (h: number) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? 'am' : 'pm'}`;

/**
 * Shown on the reward screen after a student's first couple of saved sessions: the moment they have just been rewarded is the one
 * time they are likely to say yes to installing the app and to a reminder. It never appears again after that.
 */
export function ComeBackCard() {
  const { data } = useStore();
  const s = data.settings;
  const install = useInstall();
  const [perm, setPerm] = useState<NotifyPermission>(() => notifyPermission());
  const [background, setBackground] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    void nudgeSupport().then((n) => setBackground(n.background));
  }, []);

  const offers = comeBackOffers({
    realSessions: data.sessions.filter((x) => !x.demo).length,
    standalone: install.standalone,
    canPrompt: install.canPrompt,
    ios: install.ios,
    installDismissed: s.installHintDismissed,
    permission: perm,
    notify: s.notify,
    notifyDismissed: s.notifyPromptDismissed,
  });
  // Only one ask at a time right after a session: installing comes first, and reminders get their turn once that is settled.
  const showInstall = offers.install;
  const showRemind = offers.remind && !offers.install;
  if (hidden || (!showInstall && !showRemind)) return null;

  async function remind() {
    const p = await requestNotifyPermission();
    setPerm(p);
    if (p === 'granted') {
      updateSettings({ notify: true, notifyPromptDismissed: true });
      showToast('Reminders on. You can change them in Settings.');
    } else if (p === 'denied') {
      showToast('Notifications are blocked for this site. Allow them in your browser’s site settings.', 'error');
    }
  }

  return (
    <section className="card prompt-card rw-comeback" aria-labelledby="cb-h">
      <h2 id="cb-h" className="card-title">
        Make tomorrow easy
      </h2>
      {showInstall && (
        <div className="rw-cb-row">
          <span className="rw-cb-text">
            <strong>Open Hexagon like an app</strong>
            {install.canPrompt ? (
              <span className="muted small">Full screen, one tap from your home screen, and it works offline.</span>
            ) : (
              <span className="muted small">
                On iPhone: tap <Icon name="share" size={14} className="inline-icon" /> <strong>Share</strong> in Safari, then <strong>Add to Home Screen</strong>.
              </span>
            )}
          </span>
          {install.canPrompt && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void install.prompt()}>
              <Icon name="download" size={16} /> Install
            </button>
          )}
        </div>
      )}
      {showRemind && (
        <div className="rw-cb-row">
          <span className="rw-cb-text">
            <strong>A friendly reminder</strong>
            <span className="muted small">
              {background
                ? `A gentle nudge around ${hourText(s.nudgeHour)} on days you haven’t studied. One a day at most.`
                : 'A buzz when a timer ends, and a note of what you earned.'}
            </span>
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void remind()}>
            Remind me
          </button>
        </div>
      )}
      <button type="button" className="link-btn rw-cb-skip" onClick={() => setHidden(true)}>
        Not now
      </button>
    </section>
  );
}
