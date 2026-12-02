import { describe, expect, it } from 'vitest';
import { FREEZE_PRICE, ITEMS, buyFreeze, buyItem, emptyShop, equip, itemById, mergeShops, sanitizeShop, spareHoney, spentHoney } from './shop';
import type { StudySession } from '../types';

const MIN = 60_000;
const session = (minutes: number, extra: Partial<StudySession> = {}): StudySession => ({ id: `s${minutes}${JSON.stringify(extra)}`, subjectId: 'a', topic: '', goal: '', notes: '', mode: 'stopwatch', startedAt: Date.now(), endedAt: Date.now(), studiedMs: minutes * MIN, breakMs: 0, friendIds: [], ...extra }) as StudySession;

describe('spare honey', () => {
  it('is the honey cells you have earned, minus what you have spent', () => {
    const sessions = [session(300)]; // 60 cells
    expect(spareHoney(sessions, emptyShop())).toBe(60);
    const shop = { ...emptyShop(), owned: ['party-hat'], freezeBuys: ['2026-12-01'] };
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
    const s = sanitizeShop({ owned: ['crown', 'nope', 7, 'crown'], equipped: { hat: 'beanie', face: 'glasses' }, freezeBuys: ['2026-12-01', 'yesterday', 4] });
    expect(s.owned).toEqual(['crown']);
    expect(s.equipped).toEqual({});
    expect(s.freezeBuys).toEqual(['2026-12-01']);
  });

  it('start empty from nothing at all', () => {
    expect(sanitizeShop(undefined)).toEqual(emptyShop());
    expect(sanitizeShop('junk')).toEqual(emptyShop());
  });

  it('merge by joining what each device bought, and never lose a purchase', () => {
    const a = { owned: ['crown'], equipped: { hat: 'crown' }, freezeBuys: ['2026-12-01', '2026-12-01'] };
    const b = { owned: ['glasses'], equipped: { face: 'glasses' }, freezeBuys: ['2026-12-01', '2026-12-02'] };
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
