import { describe, expect, it } from 'vitest';
import { applySyncDoc, docKey, mergeDocs, parseSyncDoc, toSyncDoc } from './syncMerge';
import { emptyData } from '../data/seed';
import { parseAppData } from '../storage/adapter';
import type { AppData } from '../types';

const withShop = (shop: AppData['shop']): AppData => ({ ...emptyData(), shop });

describe('the shop travels with the account', () => {
  it('goes into the synced document, and a document from before the shop still reads', () => {
    const doc = toSyncDoc(withShop({ owned: ['crown'], equipped: { hat: 'crown' }, freezeBuys: ['2026-12-01'], claimed: [] }));
    expect(doc.shop).toEqual({ owned: ['crown'], equipped: { hat: 'crown' }, freezeBuys: ['2026-12-01'], claimed: [] });
    const old = parseSyncDoc({ settings: doc.settings, subjects: [], sessions: [], exams: [], garage: [], builds: {} });
    expect(old?.shop).toEqual({ owned: [], equipped: {}, freezeBuys: [], claimed: [] });
  });

  it('changes the document key when something is bought, so it gets saved', () => {
    expect(docKey(toSyncDoc(withShop({ owned: [], equipped: {}, freezeBuys: [], claimed: [] })))).not.toBe(docKey(toSyncDoc(withShop({ owned: ['beanie'], equipped: {}, freezeBuys: [], claimed: [] }))));
  });

  it('keeps what two devices each bought, and what each is wearing', () => {
    const phone = toSyncDoc(withShop({ owned: ['crown'], equipped: { hat: 'crown' }, freezeBuys: ['2026-12-01'], claimed: [] }));
    const laptop = toSyncDoc(withShop({ owned: ['glasses'], equipped: { face: 'glasses' }, freezeBuys: ['2026-12-02'], claimed: [] }));
    const { doc } = mergeDocs(null, phone, laptop);
    expect(doc.shop?.owned).toEqual(['crown', 'glasses']);
    expect(doc.shop?.equipped).toEqual({ hat: 'crown', face: 'glasses' });
    expect(doc.shop?.freezeBuys).toEqual(['2026-12-01', '2026-12-02']);
    const applied = applySyncDoc(emptyData(), doc);
    expect(applied.shop.owned).toEqual(['crown', 'glasses']);
  });

  it('is read from saved data, tidied if damaged, and empty for data saved before the shop', () => {
    const saved = parseAppData({ version: 1, settings: {}, subjects: [], sessions: [], exams: [], friends: [], garage: [], builds: {}, shop: { owned: ['crown', 'nope'], equipped: { hat: 'beanie' }, freezeBuys: ['x'], claimed: [] } });
    expect(saved?.shop).toEqual({ owned: ['crown'], equipped: {}, freezeBuys: [], claimed: [] });
    const older = parseAppData({ version: 1, settings: {}, subjects: [], sessions: [], exams: [], friends: [], garage: [], builds: {} });
    expect(older?.shop).toEqual({ owned: [], equipped: {}, freezeBuys: [], claimed: [] });
  });
});
