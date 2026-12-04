import { useState } from 'react';
import { Bar } from './bits';
import { Burst } from './Burst';
import { claimQuest, useStore } from '../store/store';
import { showToast, useNow } from '../hooks/hooks';
import { CHEST_ID, CHEST_REWARD, SHOWN_QUESTS, prioritizeQuests, questBoard, questContext, type QuestRow } from '../lib/quests';
import { isOnboarded } from '../lib/onboarding';
import { todayMs } from '../lib/stats';
import { MIN, dayKey, formatDuration } from '../lib/time';

/**
 * Home: what to get done today. The daily study goal is the main thing; up to two quests sit under it, quieter. Any further quest and the
 * all-quests bonus are one tap away (or shown straight away when there is honey to collect). Honey from quests is spent in the shop, never in the hive.
 */
export function TodaysObjectives() {
  const { data } = useStore();
  const now = useNow(true, 30_000);
  const [burst, setBurst] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  if (!isOnboarded(data) || !data.subjects.some((s) => !s.demo)) return null;

  const day = dayKey(now);
  const board = questBoard(day, questContext(data, now), data.shop.claimed);
  const ordered = prioritizeQuests(board.rows);
  const shown = ordered.slice(0, SHOWN_QUESTS);
  const rest = ordered.slice(SHOWN_QUESTS);

  const goal = data.settings.dailyGoalMin * MIN;
  const studied = todayMs(data.sessions, now);
  const reached = goal > 0 && studied >= goal;
  const left = Math.max(0, goal - studied);

  function collect(id: string) {
    const r = claimQuest(id);
    if (!r.ok) return showToast(r.error, 'error');
    setBurst(id);
    window.setTimeout(() => setBurst((b) => (b === id ? null : b)), 1100);
    showToast(`+${r.value} spare honey`, 'success');
  }

  const questRow = ({ quest, progress, claimed, claimable }: QuestRow) => (
    <li key={quest.id} className={`quest quest-compact${progress.done ? ' is-done' : ''}`}>
      <div className="quest-main">
        <div className="quest-top">
          <span className="quest-title">{quest.title}</span>
          {!claimed && (
            <span className="muted small quest-reward-note" aria-label={`Reward: ${quest.reward} honey`}>
              +{quest.reward} honey
            </span>
          )}
        </div>
        <div className="quest-bar-row">
          <Bar value={progress.target > 0 ? progress.value / progress.target : 0} color="var(--honey)" label={`${quest.title}: ${progress.value} of ${progress.target}`} />
          <span className="muted small quest-state">{claimed ? 'Collected' : progress.done ? 'Done' : `${progress.value} of ${progress.target}`}</span>
        </div>
      </div>
      {(claimable || claimed) && (
        <div className="quest-claim">
          {claimable ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => collect(quest.id)} aria-label={`Collect ${quest.reward} honey for: ${quest.title}`}>
              Collect
            </button>
          ) : (
            <span className="quest-tick" aria-hidden="true">
              ✓
            </span>
          )}
          {burst === quest.id && <Burst count={12} />}
        </div>
      )}
    </li>
  );

  return (
    <section className="card objectives" aria-labelledby="obj-h">
      <h2 id="obj-h" className="card-title">
        Today’s objectives
      </h2>

      <div className={`goal-row${reached ? ' is-reached' : ''}`}>
        <div className="goal-top">
          <span className="goal-title">Study {formatDuration(goal)} today</span>
          <span className="goal-left num">{reached ? 'Goal reached ✓' : `${formatDuration(left)} to go`}</span>
        </div>
        <Bar value={goal > 0 ? studied / goal : 0} label={`Daily goal: ${formatDuration(studied)} of ${formatDuration(goal)}`} />
      </div>

      <ul className="quest-list">{shown.map(questRow)}</ul>

      {board.chestClaimable && (
        <div className="quest-chest is-ready">
          <span>
            <strong>All quests done</strong> <span className="muted small">bonus +{CHEST_REWARD} honey</span>
          </span>
          <span className="quest-claim">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => collect(CHEST_ID)}>
              Collect bonus
            </button>
            {burst === CHEST_ID && <Burst count={20} />}
          </span>
        </div>
      )}

      {(rest.length > 0 || !board.chestClaimable) && (
        <>
          <button type="button" className="link-btn objectives-more" aria-expanded={more} onClick={() => setMore((m) => !m)}>
            {more ? 'Show less' : rest.some((r) => r.claimable) ? 'More quests · honey to collect' : 'More quests and bonus'}
          </button>
          {more && (
            <div className="objectives-extra">
              {rest.length > 0 && <ul className="quest-list">{rest.map(questRow)}</ul>}
              {!board.chestClaimable && (
                <p className="muted small">
                  {board.chestClaimed ? `All quests done today. Bonus +${CHEST_REWARD} honey collected.` : `Finish all ${board.rows.length} quests for a bonus of +${CHEST_REWARD} honey.`} Quest honey is for the shop; it doesn’t change your hive. New quests tomorrow.
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
