import { useState } from 'react';
import { Link } from 'react-router-dom';
import { purchaseFreeze, purchaseItem, useStore, wear } from '../store/store';
import { showToast, useNow } from '../hooks/hooks';
import { Bee } from '../components/Bee';
import { Burst } from '../components/Burst';
import { Icon } from '../components/Icon';
import { FREEZE_PRICE, ITEMS, spareHoney, type ShopItem } from '../lib/shop';
import { MAX_FREEZES, streakState } from '../lib/streak';

const cellsLabel = (n: number) => `${n} ${n === 1 ? 'cell' : 'cells'}`;

/**
 * The honey shop. You spend spare honey (the cells you've earned minus what you've bought) on streak freezes and on things for Pip to wear.
 * Your hive, rank and league keep every cell either way.
 */
export default function Shop() {
  const { data } = useStore();
  const now = useNow(true, 60_000);
  const [burst, setBurst] = useState<string | null>(null);
  const shop = data.shop;
  const spare = spareHoney(data.sessions, shop);
  const freezes = streakState(data.sessions, now, shop.freezeBuys).freezes;
  const freezeFull = freezes >= MAX_FREEZES;

  function celebrate(key: string) {
    setBurst(key);
    window.setTimeout(() => setBurst((b) => (b === key ? null : b)), 1200);
  }

  function buy(item: ShopItem) {
    const r = purchaseItem(item.id);
    if (!r.ok) return showToast(r.error, 'error');
    wear(item.slot, item.id); // put it on straight away: that's the fun of it
    celebrate(item.id);
    showToast(`${item.name} bought. Pip is wearing it.`, 'success');
  }

  function buyFreezeNow() {
    const r = purchaseFreeze();
    if (!r.ok) return showToast(r.error, 'error');
    celebrate('freeze');
    showToast('Streak freeze added.', 'success');
  }

  return (
    <div className="page shop-page">
      <header className="page-head gr-head">
        <Link to="/" className="icon-btn" aria-label="Back to Home">
          <Icon name="chevron" className="flip-x" />
        </Link>
        <div>
          <p className="eyebrow">Spend your honey</p>
          <h1 className="page-title">Honey shop</h1>
        </div>
      </header>

      <section className="card shop-balance" aria-label="Your spare honey">
        <span className="shop-hex num" aria-hidden="true">
          {spare}
        </span>
        <div>
          <p className="shop-balance-title">
            <strong>{cellsLabel(spare)}</strong> to spend
          </p>
          <p className="muted small">Your hive keeps every cell you’ve ever filled. Spare honey is what you’ve earned minus what you’ve bought. Study to earn more.</p>
        </div>
      </section>

      <section className="card shop-freeze" aria-labelledby="sf-h">
        <div className="shop-row">
          <span className="shop-ice" aria-hidden="true">
            ❄
          </span>
          <div className="shop-row-text">
            <h2 id="sf-h" className="card-title">
              Streak freeze
            </h2>
            <p className="muted small">
              Covers a day you miss, so your streak lives on. You hold {freezes} of {MAX_FREEZES}. You also earn one free for every 24 cells you fill.
            </p>
          </div>
          <div className="shop-buy">
            <button type="button" className="btn btn-primary btn-sm" onClick={buyFreezeNow} disabled={freezeFull || spare < FREEZE_PRICE}>
              {freezeFull ? 'Full' : `Buy · ${FREEZE_PRICE}`}
            </button>
            {burst === 'freeze' && <Burst count={14} />}
          </div>
        </div>
        {!freezeFull && spare < FREEZE_PRICE && <p className="hint">You need {FREEZE_PRICE - spare} more spare honey.</p>}
      </section>

      <section aria-labelledby="sw-h" className="stack">
        <h2 id="sw-h" className="section-title">
          Pip’s wardrobe
        </h2>
        <ul className="shop-grid">
          {ITEMS.map((item) => {
            const owned = shop.owned.includes(item.id);
            const worn = shop.equipped[item.slot] === item.id;
            const short = item.price - spare;
            return (
              <li key={item.id} className={`card shop-item${worn ? ' is-worn' : ''}`}>
                <div className="shop-preview">
                  <Bee pose={worn ? 'cheering' : 'idle'} size={92} outfit={{ [item.slot]: item.id }} />
                  {burst === item.id && <Burst count={18} />}
                </div>
                <strong>{item.name}</strong>
                <span className="muted small">{item.blurb}</span>
                {owned ? (
                  <button type="button" className={`btn btn-sm ${worn ? 'btn-secondary' : 'btn-primary'}`} onClick={() => wear(item.slot, worn ? null : item.id)} aria-pressed={worn}>
                    {worn ? 'Take off' : 'Put on'}
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => buy(item)} disabled={short > 0}>
                    {short > 0 ? `${item.price} · need ${short} more` : `Buy · ${item.price}`}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
