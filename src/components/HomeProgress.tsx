import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { HiveMini, MINI_CELLS } from './HiveMini';
import { Icon } from './Icon';
import { useNow } from '../hooks/hooks';
import { COMB_CAPACITY, hiveSummary } from '../lib/hive';
import { isOnboarded } from '../lib/onboarding';
import { currentStreak } from '../lib/stats';
import { streakState } from '../lib/streak';
import { useStore } from '../store/store';

/**
 * Home: how your studying is building up, in one line. The streak (days in a row), the hive (honey cells from focused time) and your hive rank.
 * It leads to Progress, where the full honeycomb, charts and statistics live. Spendable honey and the shop are in Progress too, and the league is
 * under Together, so each kind of number has one home.
 */
export function HomeProgress() {
  const { data } = useStore();
  const now = useNow(true, 60_000);
  const { sessions } = data;
  const bought = data.shop.freezeBuys;
  const streak = useMemo(() => currentStreak(sessions, now, bought), [sessions, now, bought]);
  const freezes = useMemo(() => streakState(sessions, now, bought), [sessions, now, bought]);
  const hive = useMemo(() => hiveSummary(sessions), [sessions]);
  // Nothing to show until there is something real to count: a brand-new hive is just an empty picture.
  if (!isOnboarded(data) || !sessions.some((s) => !s.demo)) return null;

  const filled = hive.inCurrent === 0 ? 0 : Math.max(1, Math.round((hive.inCurrent / COMB_CAPACITY) * MINI_CELLS));
  const started = hive.cells > 0;

  return (
    <div className="home-progress">
      <Link to="/progress" className="card strip hive-strip" aria-label={`Your progress: ${started ? `${hive.rank.name}, ${hive.cells} honey cells` : 'your hive starts with your first honey cell'}${streak.days > 0 ? `, ${streak.days} day streak` : ''}. Open progress.`}>
        <HiveMini filled={filled} width={72} />
        <span className="strip-text">
          <span className="eyebrow">Your hive</span>
          <strong>{started ? hive.rank.name : 'Starts with your first cell'}</strong>
          <span className="muted small">
            {started ? `${hive.cells} honey ${hive.cells === 1 ? 'cell' : 'cells'}` : '5 focused minutes fills one'}
          </span>
        </span>
        {streak.days > 0 && (
          <span className="tag tag-honey progress-streak" title="Days in a row with at least 10 focused minutes">
            <Icon name="flame" size={14} /> {streak.days} {streak.days === 1 ? 'day' : 'days'}
          </span>
        )}
        <Icon name="chevron" size={20} className="strip-go" />
      </Link>
      {freezes.savedYesterday && <p className="small streak-saved">A freeze covered yesterday, so your streak is safe. Study today to keep it going.</p>}
    </div>
  );
}
