import { useState } from 'react';
import { Bar } from './bits';
import { Burst } from './Burst';
import { claimQuest, useStore } from '../store/store';
import { showToast, useNow } from '../hooks/hooks';
import { CHEST_ID, CHEST_REWARD, questBoard, questContext } from '../lib/quests';
import { isOnboarded } from '../lib/onboarding';
import { dayKey } from '../lib/time';

/** The Home card for today's three quests. Finish one, tap to collect its honey; finish all three for a bonus. They start fresh each day. */
export function QuestsCard() {
  const { data } = useStore();
  const now = useNow(true, 30_000);
  const [burst, setBurst] = useState<string | null>(null);
  if (!isOnboarded(data) || !data.subjects.some((s) => !s.demo)) return null;

  const day = dayKey(now);
  const board = questBoard(day, questContext(data, now), data.shop.claimed);

  function collect(id: string) {
    const r = claimQuest(id);
    if (!r.ok) return showToast(r.error, 'error');
    setBurst(id);
    window.setTimeout(() => setBurst((b) => (b === id ? null : b)), 1100);
    showToast(`+${r.value} spare honey`, 'success');
  }

  return (
    <section className="card quests-card" aria-labelledby="quests-h">
      <div className="card-head">
        <h2 id="quests-h" className="card-title">
          Daily quests
        </h2>
        <span className="tag tag-honey">{board.doneCount} of {board.rows.length}</span>
      </div>
      <ul className="quest-list">
        {board.rows.map(({ quest, progress, claimed, claimable }) => (
          <li key={quest.id} className={`quest${progress.done ? ' is-done' : ''}`}>
            <div className="quest-main">
              <div className="quest-top">
                <span className="quest-title">{quest.title}</span>
                <span className="quest-reward num" aria-label={`Reward: ${quest.reward} spare honey`}>
                  +{quest.reward}
                </span>
              </div>
              <Bar value={progress.target > 0 ? progress.value / progress.target : 0} color="var(--honey)" label={`${quest.title}: ${progress.value} of ${progress.target}`} />
              <span className="muted small">{claimed ? 'Collected' : progress.done ? 'Done' : `${progress.value} of ${progress.target}`}</span>
            </div>
            <div className="quest-claim">
              {claimable ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => collect(quest.id)}>
                  Collect
                </button>
              ) : claimed ? (
                <span className="quest-tick" aria-hidden="true">
                  ✓
                </span>
              ) : null}
              {burst === quest.id && <Burst count={12} />}
            </div>
          </li>
        ))}
      </ul>
      <div className={`quest-chest${board.allDone ? ' is-ready' : ''}`}>
        <span>
          <strong>All three</strong> <span className="muted small">bonus +{CHEST_REWARD}</span>
        </span>
        <span className="quest-claim">
          {board.chestClaimable ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => collect(CHEST_ID)}>
              Collect bonus
            </button>
          ) : board.chestClaimed ? (
            <span className="muted small">Collected ✓</span>
          ) : (
            <span className="muted small">{board.rows.length - board.doneCount} to go</span>
          )}
          {burst === CHEST_ID && <Burst count={20} />}
        </span>
      </div>
      <p className="muted small quest-note">Honey from quests goes to your shop. It doesn’t change your hive. New quests tomorrow.</p>
    </section>
  );
}
