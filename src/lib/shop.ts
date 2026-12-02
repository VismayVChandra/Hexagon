import type { StudySession } from '../types';
import { cellsFromMs, timedMs } from './hive';
import { MAX_FREEZES } from './streak';
import { REFERRAL_MAX, claimReward, isClaimKey, isReferralKey } from './quests';

/**
 * The honey shop. Honey cells are never spent: your hive, rank and league always count every cell you have ever filled. What you spend is
 * your spare honey, which is those cells minus what you have already bought. So buying something can never shrink your hive.
 *
 * What is stored is only what you own and what you have on (and the days streak freezes were bought), so spare honey is worked out from
 * the saved sessions every time, and two devices can merge by simply joining what each one bought.
 */
export type Slot = 'hat' | 'face';

export interface ShopItem {
  id: string;
  slot: Slot;
  name: string;
  /** Spare honey cells. 12 cells is an hour of focus. */
  price: number;
  blurb: string;
}

export const FREEZE_PRICE = 30;

export const ITEMS: ShopItem[] = [
  { id: 'party-hat', slot: 'hat', name: 'Party hat', price: 25, blurb: 'For celebrating every cell.' },
  { id: 'beanie', slot: 'hat', name: 'Cosy beanie', price: 40, blurb: 'Warm for late-night sessions.' },
  { id: 'headphones', slot: 'hat', name: 'Study headphones', price: 40, blurb: 'Music on, world off.' },
  { id: 'scholar-cap', slot: 'hat', name: 'Scholar cap', price: 60, blurb: 'For someone who is clearly going places.' },
  { id: 'crown', slot: 'hat', name: 'Golden crown', price: 150, blurb: 'Queen bee energy.' },
  { id: 'glasses', slot: 'face', name: 'Round glasses', price: 30, blurb: 'Looks very well read.' },
  { id: 'shades', slot: 'face', name: 'Cool shades', price: 45, blurb: 'Too bright a future to look at.' },
];

export const itemById = (id: string | undefined): ShopItem | undefined => ITEMS.find((i) => i.id === id);

export interface ShopState {
  /** Item ids bought. */
  owned: string[];
  /** What Pip is wearing, if anything. */
  equipped: { hat?: string; face?: string };
  /** The day (YYYY-MM-DD) each streak freeze was bought, one entry per freeze. */
  freezeBuys: string[];
  /** Daily-quest rewards already collected, as "2026-12-02:cells-6". Each one adds its honey to what you can spend. */
  claimed: string[];
}

export const emptyShop = (): ShopState => ({ owned: [], equipped: {}, freezeBuys: [], claimed: [] });

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Reads a saved shop, dropping anything that isn't a real item, a real day or something you own. */
export function sanitizeShop(raw: unknown): ShopState {
  const o = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const owned = [...new Set(Array.isArray(o.owned) ? o.owned.filter((x): x is string => typeof x === 'string' && !!itemById(x)) : [])].sort();
  const eq = typeof o.equipped === 'object' && o.equipped !== null ? (o.equipped as Record<string, unknown>) : {};
  const wear = (slot: Slot) => (typeof eq[slot] === 'string' && owned.includes(eq[slot] as string) && itemById(eq[slot] as string)?.slot === slot ? (eq[slot] as string) : undefined);
  const freezeBuys = (Array.isArray(o.freezeBuys) ? o.freezeBuys.filter((x): x is string => typeof x === 'string' && DAY_KEY.test(x)) : []).sort().slice(0, 500);
  // Every reward ever collected is kept (about four a day, so a year is a few dozen kilobytes): dropping old ones would quietly take honey away.
  const claimed = [...new Set(Array.isArray(o.claimed) ? o.claimed.filter((x): x is string => typeof x === 'string' && isClaimKey(x)) : [])].sort().slice(0, 6000);
  return { owned, equipped: { ...(wear('hat') ? { hat: wear('hat') } : {}), ...(wear('face') ? { face: wear('face') } : {}) }, freezeBuys, claimed };
}

/** What has been spent so far. */
export function spentHoney(shop: ShopState): number {
  return shop.owned.reduce((n, id) => n + (itemById(id)?.price ?? 0), 0) + shop.freezeBuys.length * FREEZE_PRICE;
}

/** Honey won from daily quests (spare honey only: the hive doesn't count it). */
export const questHoney = (shop: ShopState): number => {
  const refs = shop.claimed.filter(isReferralKey).slice(0, REFERRAL_MAX); // invites pay for the first five friends only
  return shop.claimed.filter((k) => !isReferralKey(k)).reduce((n, k) => n + claimReward(k), 0) + refs.reduce((n, k) => n + claimReward(k), 0);
};

/** Honey cells earned in all (the same count as the hive): timed sessions of your own only. */
export const earnedHoney = (sessions: StudySession[]): number => cellsFromMs(timedMs(sessions.filter((s) => !s.demo)));

/** Honey you can spend right now: cells earned plus quest rewards, minus what you've bought. Never negative, and never touches the hive. */
export const spareHoney = (sessions: StudySession[], shop: ShopState): number => Math.max(0, earnedHoney(sessions) + questHoney(shop) - spentHoney(shop));

export type ShopResult = { ok: true; shop: ShopState } | { ok: false; error: string };

export function buyItem(shop: ShopState, id: string, spare: number): ShopResult {
  const item = itemById(id);
  if (!item) return { ok: false, error: 'That isn’t in the shop.' };
  if (shop.owned.includes(id)) return { ok: false, error: 'You already own that.' };
  if (spare < item.price) return { ok: false, error: `You need ${item.price - spare} more spare honey for ${item.name}.` };
  return { ok: true, shop: { ...shop, owned: [...shop.owned, id].sort() } };
}

/** Buying a streak freeze: refused when the stock is already full, so honey is never wasted. */
export function buyFreeze(shop: ShopState, day: string, spare: number, inStock: number): ShopResult {
  if (inStock >= MAX_FREEZES) return { ok: false, error: `You already hold the most freezes you can (${MAX_FREEZES}).` };
  if (spare < FREEZE_PRICE) return { ok: false, error: `You need ${FREEZE_PRICE - spare} more spare honey for a streak freeze.` };
  return { ok: true, shop: { ...shop, freezeBuys: [...shop.freezeBuys, day].sort() } };
}

/** Put something on, or take it off (id = null). Only things you own can be worn, one hat and one pair of glasses at a time. */
export function equip(shop: ShopState, slot: Slot, id: string | null): ShopState {
  const equipped = { ...shop.equipped };
  if (id === null) delete equipped[slot];
  else if (shop.owned.includes(id) && itemById(id)?.slot === slot) equipped[slot] = id;
  return { ...shop, equipped };
}

/** Puts a quest reward in the pile. Collecting the same one twice changes nothing. */
export const collect = (shop: ShopState, key: string): ShopState => {
  if (!isClaimKey(key) || shop.claimed.includes(key)) return shop;
  if (isReferralKey(key) && shop.claimed.filter(isReferralKey).length >= REFERRAL_MAX) return shop;
  return { ...shop, claimed: [...shop.claimed, key].sort() };
};

/** Joins what two devices bought: everything either one owns, and every freeze bought on either (the larger count for each day). */
export function mergeShops(a: ShopState, b: ShopState): ShopState {
  const count = (list: string[]) => list.reduce<Record<string, number>>((m, d) => ((m[d] = (m[d] ?? 0) + 1), m), {});
  const ca = count(a.freezeBuys);
  const cb = count(b.freezeBuys);
  const freezeBuys = [...new Set([...Object.keys(ca), ...Object.keys(cb)])].sort().flatMap((d) => Array<string>(Math.max(ca[d] ?? 0, cb[d] ?? 0)).fill(d));
  return sanitizeShop({ owned: [...a.owned, ...b.owned], equipped: { hat: a.equipped.hat ?? b.equipped.hat, face: a.equipped.face ?? b.equipped.face }, freezeBuys, claimed: [...a.claimed, ...b.claimed] });
}
