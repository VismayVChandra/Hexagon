import { Link } from 'react-router-dom';
import { updateSettings, useStore } from '../store/store';
import { useInstall, useNow } from '../hooks/hooks';
import { AccountPrompt, PresencePrompt } from '../components/AccountCard';
import { NotifyPrompt } from '../components/AlertSettings';
import { CarOfDayCard } from '../components/CarOfDayCard';
import { RecapCard } from '../components/RecapCard';
import { TodaysFocus } from '../components/TodaysFocus';
import { TodaysObjectives } from '../components/TodaysObjectives';
import { HomeProgress } from '../components/HomeProgress';
import { HomeTogether } from '../components/HomeTogether';
import { Icon } from '../components/Icon';
import { isOnboarded } from '../lib/onboarding';
import { homeInstallWanted } from '../lib/comeback';
import { greeting } from '../lib/time';

/**
 * Home answers three questions, in this order: what should I do now (Today's focus), how am I doing today (objectives, with the hive and streak
 * in one line), and what is worth a look next (the car of the day, and friends). Everything else lives in its own place:
 * the full hive, statistics, honey shop and garage in Progress; friends, the league and its results in Together; the admin dashboard in Settings.
 */
export default function Home() {
  const { data } = useStore();
  const now = useNow(true, 30_000);
  const install = useInstall();
  const { settings, sessions } = data;
  const name = settings.displayName.trim();

  // Someone who hasn't done anything yet gets one clear thing to do instead of an empty dashboard.
  const fresh = !isOnboarded(data);

  const showInstall = homeInstallWanted({ realSessions: sessions.filter((s) => !s.demo).length, standalone: install.standalone, canPrompt: install.canPrompt, ios: install.ios, installDismissed: settings.installHintDismissed });

  return (
    <div className="page home">
      <header className="home-head">
        <div className="home-head-text">
          <p className="t-small home-date">{new Date(now).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
          <h1 className="home-title">
            {greeting(now)}
            {name ? `, ${name}` : ''}
          </h1>
        </div>
        <Link to="/settings" className="icon-btn home-settings" aria-label="Settings">
          <Icon name="settings" size={22} />
        </Link>
      </header>

      <div className={`home-cols${fresh ? ' is-solo' : ''}`}>
        <div className="home-col home-col-main">
          <TodaysFocus />
          <CarOfDayCard />
        </div>
        {!fresh && (
          <div className="home-col home-col-side">
            <TodaysObjectives />
            <HomeProgress />
            <HomeTogether />
          </div>
        )}
      </div>

      <div className="home-foot">
        <RecapCard />

        {/* One gentle prompt at a time: the first one that applies is shown, the rest wait their turn. */}
        <div className="prompt-slot">
          {showInstall && (
            <section className="card install-card" aria-labelledby="inst-h">
              <div className="card-head">
                <h2 id="inst-h" className="card-title">
                  Add Hexagon to your home screen
                </h2>
                <button type="button" className="icon-btn" aria-label="Dismiss install tip" onClick={() => updateSettings({ installHintDismissed: true })}>
                  <Icon name="x" />
                </button>
              </div>
              {install.canPrompt ? (
                <>
                  <p className="muted">Open it like an app, full screen, and use it offline.</p>
                  <button type="button" className="btn btn-secondary" onClick={() => void install.prompt()}>
                    <Icon name="download" size={18} /> Install app
                  </button>
                </>
              ) : (
                <p className="muted">
                  On iPhone or iPad: tap <Icon name="share" size={16} className="inline-icon" /> <strong>Share</strong> in Safari, then <strong>Add to Home Screen</strong>.
                </p>
              )}
            </section>
          )}
          <AccountPrompt />
          <PresencePrompt />
          <NotifyPrompt />
        </div>
      </div>
    </div>
  );
}
