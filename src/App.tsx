import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { HashRouter, Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { checkForAway, dismissSummary, heartbeat, initStore, resolveAway, startFresh, updateSettings, useStore, watchOtherTabs } from './store/store';
import { useApplyTheme, useResolvedTheme } from './lib/theme';
import { initCloud } from './cloud/cloud';
import { analytics, setAnalyticsEnabled } from './cloud/analytics';
import { dismissToast, useNow, useToasts } from './hooks/hooks';
import { computeView, countdownEndedAt, recoveryPlan, type RecoveryPlan } from './lib/timer';
import { dayKey, formatClock, formatDayLabel, formatDuration, formatTimeOfDay } from './lib/time';
import { comebackWanted } from './lib/onboarding';
import { PipCompanion } from './components/PipCompanion';
import { initTouchFx } from './lib/touchFx';
import { Icon, Logo } from './components/Icon';
import { Dialog } from './components/Dialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useUpdateReady } from './lib/appUpdate';
import { AmbientHost } from './components/AmbientHost';
import { CueHost } from './components/CueHost';
import { SubjectDot, Toggle } from './components/bits';
import Home from './pages/Home';
import Study from './pages/Study';
import Session from './pages/Session';
const Progress = lazy(() => import('./pages/Progress'));
const Friends = lazy(() => import('./pages/Friends'));
const Exams = lazy(() => import('./pages/Exams'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const Garage = lazy(() => import('./pages/Garage'));
const League = lazy(() => import('./pages/League'));
const Shop = lazy(() => import('./pages/Shop'));
const Recap = lazy(() => import('./pages/Recap'));
const Race = lazy(() => import('./pages/Race'));
const CarOfDay = lazy(() => import('./pages/CarOfDay'));
const Duel = lazy(() => import('./pages/Duel'));
const AdminPage = lazy(() => import('./pages/Admin'));
const FriendProfile = lazy(() => import('./pages/FriendProfile'));
import Welcome from './pages/Welcome';
import Reward from './pages/Reward';
import WelcomeBack from './pages/WelcomeBack';

function Splash({ children }: { children?: React.ReactNode }) {
  return (
    <div className="splash" role="status">
      <Logo size={96} />
      {children ?? <p className="muted">Opening your study space…</p>}
    </div>
  );
}

/** Shown for a moment while a screen that loads on demand arrives. */
function ScreenLoading() {
  return <div className="page-loading" role="status" aria-busy="true" aria-label="Loading" />;
}

/** Tells someone who has the app open that a newer version has arrived. Reloading keeps a running session, because it is saved. */
function UpdateBanner() {
  const ready = useUpdateReady();
  if (!ready) return null;
  return (
    <div className="banner banner-info" role="status">
      <Icon name="check" />
      <p>A new version of Hexagon is ready.</p>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => window.location.reload()}>
        Refresh
      </button>
    </div>
  );
}

function ToastHost() {
  const toasts = useToasts();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          <span>{t.message}</span>
          {t.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                dismissToast(t.id);
                t.action?.onClick();
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function ResumeBar() {
  const { data } = useStore();
  const active = data.active;
  const now = useNow(!!active && !!active.resumedAt, 1000);
  const loc = useLocation();
  if (!active || loc.pathname === '/session') return null;
  const v = computeView(active, now);
  const subject = data.subjects.find((s) => s.id === active.subjectId);
  const label = v.done ? 'Time’s up' : v.phase === 'break' ? 'On a break' : v.running ? 'Studying' : 'Paused';
  return (
    <Link to="/session" className="resume-bar">
      <SubjectDot subject={subject} size={12} />
      <span className="resume-text">
        <strong>{label}</strong> · {subject?.name ?? 'Session'}
      </span>
      <span className="resume-time" aria-label={`Timer ${formatClock(v.displayMs)}`}>
        {formatClock(v.displayMs)}
      </span>
      <span className="resume-go">
        Return <Icon name="chevron" size={16} />
      </span>
    </Link>
  );
}

function Shell() {
  const { data, persistFailed, storageKind, away } = useStore();
  const navigate = useNavigate();
  const loc = useLocation();
  const redirected = useRef(false);
  const active = data.active;
  const inSession = loc.pathname === '/session';
  const theme = useResolvedTheme(data.settings.theme);
  const toggleTheme = () => updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' });

  // Session recovery: if the app opens with a session in progress, take the student straight back to it.
  useEffect(() => {
    if (redirected.current) return;
    redirected.current = true;
    if (active && loc.pathname !== '/session') navigate('/session', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Heartbeat: lets us notice if the app was closed for a long time while a session was "running".
  const running = !!active && active.resumedAt != null;
  useEffect(() => {
    if (!running) return;
    // Only a page that is on screen counts as "seen": a tab left open in the background keeps its timers going but nobody is looking.
    const id = window.setInterval(() => document.visibilityState === 'visible' && heartbeat(), 15_000);
    const onHide = () => heartbeat();
    const onVis = () => document.visibilityState === 'hidden' && heartbeat();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [running]);

  // Coming back to a session nobody has looked at for a while (the page stayed open): ask, rather than counting the gap.
  const hasActive = !!active;
  useEffect(() => {
    if (!hasActive) return;
    const onBack = () => document.visibilityState === 'visible' && checkForAway();
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('pageshow', onBack);
    return () => {
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('pageshow', onBack);
    };
  }, [hasActive]);

  // The celebration card is shown once: drop it when the student moves on from Home.
  useEffect(() => {
    if (loc.pathname !== '/') dismissSummary();
  }, [loc.pathname]);

  // Move focus to the page heading on route change, for keyboard and screen-reader users.
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);

  return (
    <div className={`shell${inSession ? ' shell-session' : ''}${loc.pathname === '/' ? ' shell-home' : ''}`}>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>
        Skip to content
      </a>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Hexagon home">
          <Logo size={38} />
          <span>Hexagon</span>
        </Link>
        <div className="topbar-actions">
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <Link to="/settings" className="icon-btn" aria-label="Settings">
            <Icon name="settings" />
          </Link>
        </div>
      </header>

      <nav className="nav" aria-label="Main">
        <div className="nav-inner">
          <NavLink to="/" end className="nav-link">
            <Icon name="home" />
            <span>Home</span>
          </NavLink>
          <NavLink to="/progress" className="nav-link">
            <Icon name="chart" />
            <span>Progress</span>
          </NavLink>
          <NavLink to={active ? '/session' : '/study'} className="nav-study" aria-label={active ? 'Return to session' : 'Start studying'}>
            <span className="nav-study-hex">
              <Icon name={active ? 'clock' : 'play'} size={22} />
              <span className="nav-study-in" aria-hidden="true">
                {active ? 'Session' : 'Study'}
              </span>
            </span>
            <span className="nav-study-out">{active ? 'Session' : 'Study'}</span>
          </NavLink>
          <NavLink to="/friends" className="nav-link">
            <Icon name="users" />
            <span>Friends</span>
          </NavLink>
          <NavLink to="/exams" className="nav-link">
            <Icon name="calendar" />
            <span>Exams</span>
          </NavLink>
          <NavLink to="/settings" className="nav-link nav-settings">
            <Icon name="settings" />
            <span>Settings</span>
          </NavLink>
        </div>
      </nav>

      <main id="main" ref={mainRef} tabIndex={-1} className="main">
        {persistFailed && (
          <div className="banner banner-warn" role="alert">
            <Icon name="alert" />
            <p>
              {storageKind === 'memory'
                ? 'Your browser is blocking storage, so nothing will be kept after you close this tab.'
                : 'We couldn’t save your latest changes — storage may be full or blocked. Export your data in Settings to be safe.'}
            </p>
          </div>
        )}
        <UpdateBanner />
        <ErrorBoundary resetKey={loc.pathname}>
          <Suspense fallback={<ScreenLoading />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      <ResumeBar />
      <PipCompanion />
      <AmbientHost />
      <CueHost />
      <ToastHost />

      <Dialog open={!!away} onClose={() => resolveAway('continue')} title={away && active ? awayTitle(recoveryPlan(active, Date.now())) : 'Still studying?'} small dismissible={false}>
        {away && active && <AwayChoices onSaved={() => navigate('/done', { replace: true })} />}
      </Dialog>
    </div>
  );
}

function awayTitle(plan: RecoveryPlan): string {
  return plan.countdownDone ? 'Your countdown finished' : plan.paused ? 'You left a session paused' : 'Still studying?';
}

/** "today at 5:02 pm", "yesterday at 11:40 pm", or the date. */
function whenText(ts: number, now: number): string {
  const day = formatDayLabel(dayKey(ts), now);
  return `${day === 'Today' ? 'today' : day === 'Yesterday' ? 'yesterday' : day} at ${formatTimeOfDay(ts)}`;
}

/**
 * Shown when a session was left behind, on app load or when the app comes back to the front. It says what Hexagon can vouch for (up to the last
 * time it saw the session open) and lets the student finish it, carry on, or let it go. Time nobody saw is only counted if they say they were
 * studying, and then only up to a limit, so a forgotten session never turns into hours of study.
 */
function AwayChoices({ onSaved }: { onSaved: () => void }) {
  const { data } = useStore();
  const active = data.active;
  const [counting, setCounting] = useState(false);
  if (!active) return null;
  const now = Date.now();
  const plan = recoveryPlan(active, now);
  const subject = data.subjects.find((s) => s.id === active.subjectId)?.name ?? 'your session';
  const claim = plan.claimableMs != null;
  const useClaim = counting && claim;
  const amount = useClaim ? (plan.claimableMs as number) : plan.verifiedMs;
  const seenAt = formatTimeOfDay(active.lastSeenAt);
  const started = whenText(active.startedAt, now);
  const endedAt = countdownEndedAt(active);

  return (
    <>
      {plan.countdownDone ? (
        <p>
          You set a {formatDuration(plan.targetMs ?? 0)} countdown for <strong>{subject}</strong> {started}. It finished at {formatTimeOfDay(endedAt ?? now)}. Hexagon last saw it open at {seenAt}, after{' '}
          {formatDuration(plan.verifiedMs)}.
        </p>
      ) : plan.paused ? (
        <p>
          <strong>{subject}</strong> was paused after {formatDuration(plan.verifiedMs)}. You started it {started}.
        </p>
      ) : (
        <p>
          You started <strong>{subject}</strong> {started}. Hexagon last saw it open at {seenAt}, {formatDuration(plan.awayMs)} ago, after {formatDuration(plan.verifiedMs)} of study.
        </p>
      )}
      {!plan.paused && <p className="muted small">Time away isn’t counted unless you tell us you were studying.</p>}
      {claim && (
        <Toggle
          id="away-count"
          checked={counting}
          onChange={setCounting}
          label={plan.countdownDone ? `I was studying until it finished` : 'I was studying the whole time'}
          description={`Counts the extra ${formatDuration(plan.unverifiedMs)} too.`}
        />
      )}
      <div className="dialog-actions dialog-actions-stack">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            if (resolveAway(useClaim ? 'save_counting_away' : 'save')) onSaved();
          }}
        >
          {plan.countdownDone ? `Collect ${formatDuration(amount)}` : `Finish and collect ${formatDuration(amount)}`}
        </button>
        {(plan.canContinue || plan.paused) && (
          <button type="button" className="btn btn-secondary" onClick={() => resolveAway(useClaim ? 'continue_counting_away' : 'continue')}>
            {plan.paused ? 'Keep it paused' : 'Continue studying'}
          </button>
        )}
        <button type="button" className="btn btn-quiet btn-danger-text" onClick={() => resolveAway('discard')}>
          Discard it
        </button>
      </div>
    </>
  );
}

function comebackShownToday(): boolean {
  try {
    return sessionStorage.getItem('hexagon.comeback') === dayKey(Date.now());
  } catch {
    return false;
  }
}

/** Welcome, reward and come-back screens: full screen, no tab bar. */
function FullLayout() {
  const loc = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);
  return (
    <>
      <main id="main" ref={mainRef} tabIndex={-1} className="full">
        <ErrorBoundary resetKey={loc.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <ToastHost />
    </>
  );
}

function Gate() {
  const { status, loadError, data } = useStore();
  const loc = useLocation();
  // Only apply once the saved choice has loaded; until then the pre-paint script in index.html decides.
  useApplyTheme(status === 'ready' ? data.settings.theme : null, data.settings.skin, data.settings.readable);
  // Real friends (optional): check for a saved sign-in once the local data has loaded.
  useEffect(() => {
    if (status === 'ready') void initCloud();
  }, [status]);

  useEffect(() => {
    void initStore();
    return watchOtherTabs();
  }, []);

  // Touch feel: a soft ripple and a light buzz on anything tappable (the buzz follows the Settings switch).
  const hapticsOn = useRef(data.settings.haptics);
  hapticsOn.current = data.settings.haptics;
  useEffect(() => initTouchFx(() => hapticsOn.current), []);

  // Anonymous usage counts: follow the Settings switch, count one "open", and note when the app gets installed.
  const analyticsOn = data.settings.analytics;
  useEffect(() => {
    if (status !== 'ready') return;
    setAnalyticsEnabled(analyticsOn);
    if (analyticsOn) analytics.track('app_open');
  }, [status, analyticsOn]);
  // The first touch, scroll or keypress: tells people who actually used the app apart from scanners that only load the page.
  useEffect(() => {
    if (status !== 'ready') return;
    const kinds = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'scroll'];
    const off = () => kinds.forEach((k) => window.removeEventListener(k, once, true));
    function once() {
      analytics.track('app_interact');
      off();
    }
    kinds.forEach((k) => window.addEventListener(k, once, { capture: true, passive: true }));
    return off;
  }, [status]);
  useEffect(() => {
    const onInstalled = () => analytics.track('app_installed');
    window.addEventListener('appinstalled', onInstalled);
    return () => window.removeEventListener('appinstalled', onInstalled);
  }, []);

  if (status === 'loading') return <Splash />;
  if (status === 'error') {
    return (
      <Splash>
        <div className="error-panel" role="alert">
          <h1>We couldn’t open your data</h1>
          <p className="muted">
            {loadError?.kind === 'corrupt'
              ? 'The saved study data looks damaged. You can start fresh — the unreadable copy is kept aside in this browser, not deleted.'
              : 'This browser isn’t letting Hexagon read its storage. Check that cookies/site data aren’t blocked and try again.'}
          </p>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={() => void initStore()}>
              Try again
            </button>
            {loadError?.kind === 'corrupt' && (
              <button type="button" className="btn btn-quiet" onClick={() => void startFresh()}>
                Start fresh
              </button>
            )}
          </div>
        </div>
      </Splash>
    );
  }
  // After a few days away: one warm screen, once a day, never a count of missed days.
  if (loc.pathname === '/' && comebackWanted(data, Date.now(), comebackShownToday())) return <Navigate to="/back" replace />;

  return (
    <Routes>
      <Route element={<FullLayout />}>
        <Route path="welcome" element={<Welcome />} />
        <Route path="done" element={<Reward />} />
        <Route path="back" element={<WelcomeBack />} />
      </Route>
      <Route element={<Shell />}>
        <Route index element={<Home />} />
        <Route path="study" element={<Study />} />
        <Route path="session" element={<Session />} />
        <Route path="progress" element={<Progress />} />
        <Route path="friends" element={<Friends />} />
        <Route path="friends/:id" element={<FriendProfile />} />
        <Route path="exams" element={<Exams />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="garage" element={<Garage />} />
        <Route path="league" element={<League />} />
        <Route path="shop" element={<Shop />} />
        <Route path="recap" element={<Recap />} />
        <Route path="race" element={<Race />} />
        <Route path="duel/:friendId/:carId" element={<Duel />} />
        <Route path="car" element={<CarOfDay />} />
        <Route path="car/:id" element={<CarOfDay />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <Gate />
      </HashRouter>
    </ErrorBoundary>
  );
}
