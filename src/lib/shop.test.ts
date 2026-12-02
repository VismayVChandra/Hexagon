import { describe, expect, it } from 'vitest';
import { REFERRAL_MAX, REFERRAL_REWARD, referralKey } from './quests';
import { FREEZE_PRICE, ITEMS, buyFreeze, buyItem, collect, emptyShop, equip, itemById, mergeShops, questHoney, sanitizeShop, spareHoney, spentHoney } from './shop';
import type { StudySession } from '../types';

const MIN = 60_000;
const session = (minutes: number, extra: Partial<StudySession> = {}): StudySession => ({ id: `s${minutes}${JSON.stringify(extra)}`, subjectId: 'a', topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt: Date.now(), endedAt: Date.now(), studiedMs: minutes * MIN, breakMs: 0, friendIds: [], ...extra }) as StudySession;

describe('spare honey', () => {
  it('is the honey cells you have earned, minus what you have spent', () => {
    const sessions = [session(300)]; // 60 cells
    expect(spareHoney(sessions, emptyShop())).toBe(60);
    const shop = { ...emptyShop(), owned: ['party-hat'], freezeBuys: ['2026-12-01'], claimed: [] };
    expect(spentHoney(shop)).toBe(25 + FREEZE_PRICE);
    expect(spareHoney(sessions, shop)).toBe(60 - 55);
  });

  it('counts only timed sessions of your own, like the hive', () => {
    expect(spareHoney([session(60, { manual: true }), session(60, { demo: true })], emptyShop())).toBe(0);
  });

  it('is never negative', () => {
    expect(spareHoney([session(5)], { ...emptyShop(), owned: ['crown'] })).toBe(0);
  });
});

describe('buying', () => {
  it('needs enough spare honey, and says how much more', () => {
    const r = buyItem(emptyShop(), 'crown', 100);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain('50 more');
    const ok = buyItem(emptyShop(), 'crown', 150);
    expect(ok.ok && ok.shop.owned).toEqual(['crown']);
  });

  it('refuses something unknown or already owned', () => {
    expect(buyItem(emptyShop(), 'nonsense', 999).ok).toBe(false);
    expect(buyItem({ ...emptyShop(), owned: ['beanie'] }, 'beanie', 999).ok).toBe(false);
  });

  it('sells streak freezes only while the stock has room, and records the day', () => {
    const r = buyFreeze(emptyShop(), '2026-12-02', 100, 1);
    expect(r.ok && r.shop.freezeBuys).toEqual(['2026-12-02']);
    expect(buyFreeze(emptyShop(), '2026-12-02', 100, 2).ok).toBe(false); // full
    expect(buyFreeze(emptyShop(), '2026-12-02', FREEZE_PRICE - 1, 0).ok).toBe(false); // too poor
  });
});

describe('wearing things', () => {
  const shop = { ...emptyShop(), owned: ['crown', 'beanie', 'glasses'] };

  it('puts on one hat and one pair of glasses', () => {
    let s = equip(shop, 'hat', 'crown');
    s = equip(s, 'face', 'glasses');
    expect(s.equipped).toEqual({ hat: 'crown', face: 'glasses' });
    expect(equip(s, 'hat', 'beanie').equipped.hat).toBe('beanie'); // swaps the hat
  });

  it('only lets you wear what you own, in the right place', () => {
    expect(equip(shop, 'hat', 'party-hat').equipped.hat).toBeUndefined(); // not owned
    expect(equip(shop, 'face', 'crown').equipped.face).toBeUndefined(); // a hat isn't glasses
  });

  it('takes things off', () => {
    expect(equip(equip(shop, 'hat', 'crown'), 'hat', null).equipped).toEqual({});
  });
});

describe('saved shops', () => {
  it('drop unknown items, days that aren’t days, and wearing something you don’t own', () => {
    const s = sanitizeShop({ owned: ['crown', 'nope', 7, 'crown'], equipped: { hat: 'beanie', face: 'glasses' }, freezeBuys: ['2026-12-01', 'yesterday', 4], claimed: [] });
    expect(s.owned).toEqual(['crown']);
    expect(s.equipped).toEqual({});
    expect(s.freezeBuys).toEqual(['2026-12-01']);
  });

  it('start empty from nothing at all', () => {
    expect(sanitizeShop(undefined)).toEqual(emptyShop());
    expect(sanitizeShop('junk')).toEqual(emptyShop());
  });

  it('merge by joining what each device bought, and never lose a purchase', () => {
    const a = { owned: ['crown'], equipped: { hat: 'crown' }, freezeBuys: ['2026-12-01', '2026-12-01'], claimed: [] };
    const b = { owned: ['glasses'], equipped: { face: 'glasses' }, freezeBuys: ['2026-12-01', '2026-12-02'], claimed: [] };
    const m = mergeShops(a, b);
    expect(m.owned).toEqual(['crown', 'glasses']);
    expect(m.equipped).toEqual({ hat: 'crown', face: 'glasses' });
    expect(m.freezeBuys).toEqual(['2026-12-01', '2026-12-01', '2026-12-02']); // the larger count per day
    expect(mergeShops(m, m)).toEqual(m);
  });
});

describe('the catalogue', () => {
  it('has unique ids, sensible prices and both slots', () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    expect(ITEMS.every((i) => i.price > 0 && !!itemById(i.id))).toBe(true);
    expect(new Set(ITEMS.map((i) => i.slot))).toEqual(new Set(['hat', 'face']));
  });
});

describe('honey from daily quests', () => {
  it('is spare honey, on top of the cells earned', () => {
    const shop = collect(collect(emptyShop(), '2026-12-02:cells-6'), '2026-12-02:all');
    expect(questHoney(shop)).toBe(10 + 15);
    expect(spareHoney([session(60)], shop)).toBe(12 + 25); // 12 cells earned plus the rewards
  });

  it('can be collected once: the same reward twice changes nothing', () => {
    const once = collect(emptyShop(), '2026-12-02:long');
    expect(collect(once, '2026-12-02:long')).toBe(once);
    expect(once.claimed).toEqual(['2026-12-02:long']);
  });

  it('ignores rewards that are not real quests', () => {
    expect(collect(emptyShop(), '2026-12-02:made-up').claimed).toEqual([]);
    expect(sanitizeShop({ claimed: ['2026-12-02:long', 'junk', '2026-12-02:nope', 5] }).claimed).toEqual(['2026-12-02:long']);
  });

  it('survive a merge from two devices, once each', () => {
    const a = { ...emptyShop(), claimed: ['2026-12-02:long'] };
    const b = { ...emptyShop(), claimed: ['2026-12-02:long', '2026-12-02:morning'] };
    expect(mergeShops(a, b).claimed).toEqual(['2026-12-02:long', '2026-12-02:morning']);
  });

  it('do not let the hive grow: the hive counts cells, not quest honey', () => {
    // 12 cells earned, 100 of quest honey claimed: spare is bigger, the earned count (the hive) is not.
    const shop = { ...emptyShop(), claimed: ['2026-12-02:all', '2026-12-03:all', '2026-12-04:all', '2026-12-05:all', '2026-12-06:all', '2026-12-07:all'] };
    expect(spareHoney([session(60)], shop)).toBe(12 + 6 * 15);
  });
});


describe('invite rewards and the claim history', () => {
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  it('pay once per friend who joined, and are worth the same to both', () => {
    const shop = collect(emptyShop(), referralKey(id(1)));
    expect(questHoney(shop)).toBe(REFERRAL_REWARD);
    expect(collect(shop, referralKey(id(1)))).toBe(shop);
  });

  it('stop at five friends', () => {
    let shop = emptyShop();
    for (let i = 1; i <= REFERRAL_MAX + 3; i++) shop = collect(shop, referralKey(id(i)));
    expect(shop.claimed).toHaveLength(REFERRAL_MAX);
    expect(questHoney(shop)).toBe(REFERRAL_MAX * REFERRAL_REWARD);
  });

  it('keep the whole quest history, so old rewards never quietly disappear', () => {
    let shop = emptyShop();
    for (let i = 0; i < 500; i++) shop = collect(shop, `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}:all`);
    const distinct = new Set(shop.claimed).size;
    expect(sanitizeShop(shop).claimed).toHaveLength(distinct);
    expect(questHoney(sanitizeShop(shop))).toBe(distinct * 15);
  });

  it('ignore invite keys that aren’t a friendship id', () => {
    expect(collect(emptyShop(), 'referral:abc').claimed).toEqual([]);
  });
});

describe('the class league reward in the shop', () => {
  it('is collected once for each week and counts towards spare honey', () => {
    const once = collect(emptyShop(), 'league:2026-11-30');
    expect(once.claimed).toEqual(['league:2026-11-30']);
    expect(collect(once, 'league:2026-11-30')).toBe(once);
    expect(collect(once, 'league:2026-12-07').claimed).toHaveLength(2);
    expect(questHoney(collect(once, 'league:2026-12-07'))).toBe(50);
  });
});
