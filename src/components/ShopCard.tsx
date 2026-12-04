import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { spareHoney } from '../lib/shop';
import { useStore } from '../store/store';

/** The honey shop card, in Progress under Rewards. It appears after the first real session. Spare honey is for the shop only; it never changes the hive. */
export function ShopCard() {
  const { data } = useStore();
  if (!data.sessions.some((s) => !s.manual && !s.demo)) return null;
  const spare = spareHoney(data.sessions, data.shop);
  return (
    <Link to="/shop" className="card league-card shop-card" aria-label={`Honey shop. ${spare} spare honey to spend. Open.`}>
      <span className="shop-hex shop-hex-sm num" aria-hidden="true">
        {spare}
      </span>
      <span className="league-text">
        <span className="eyebrow">Honey shop</span>
        <strong>{spare} spare honey</strong>
        <span className="muted small">Rewards for quests. Spend it on streak freezes and Pip outfits. It never changes your hive.</span>
      </span>
      <Icon name="chevron" size={20} />
    </Link>
  );
}
