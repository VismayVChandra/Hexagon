import { describe, expect, it } from 'vitest';
import type { DivisionMember } from '../cloud/types';
import { cellsToPromotion, divisionAfter, divisionAt, moversFor, ordinal, rankGroup, resultMessage, zoneFor } from './division';

const member = (id: string, cells: number, me = false): DivisionMember => ({ id, name: id, cells, me });

describe('movers', () => {
  it('moves a quarter each way, and nobody in a tiny group', () => {
    expect([0, 1, 2, 3, 4, 7, 8, 19, 20].map(moversFor)).toEqual([0, 0, 0, 1, 1, 1, 2, 4, 5]);
  });
});

describe('zones', () => {
  it('puts the top in the promotion zone and the bottom in the demotion zone', () => {
    const zones = Array.from({ length: 8 }, (_, i) => zoneFor(i, 8, 20, 1));
    expect(zones).toEqual(['up', 'up', 'safe', 'safe', 'safe', 'safe', 'down', 'down']);
  });
  it('does not promote someone who barely studied, and cannot go past either end', () => {
    expect(zoneFor(0, 8, 3, 1)).toBe('safe');
    expect(zoneFor(0, 8, 50, 4)).toBe('safe'); // already in the top division
    expect(zoneFor(7, 8, 0, 0)).toBe('safe'); // nowhere lower to go
    expect(zoneFor(7, 8, 0, 1)).toBe('down');
  });
});

describe('ranking a group', () => {
  it('uses my own count from this device and keeps the server order for ties', () => {
    const rows = rankGroup([member('a', 30), member('b', 20), member('me', 10, true), member('c', 10)], 25, 1);
    expect(rows.map((r) => r.id)).toEqual(['a', 'me', 'b', 'c']);
    expect(rows.map((r) => r.place)).toEqual([1, 2, 3, 4]);
    expect(rows[3].zone).toBe('down');
    expect(rows[0].zone).toBe('up');
  });
  it('never lowers my count below what the server holds', () => {
    const rows = rankGroup([member('a', 5), member('me', 40, true)], 12, 0);
    expect(rows[0].cells).toBe(40);
  });
});

describe('how far from promotion', () => {
  it('says 0 inside the zone, and how many cells to pass the last promoted place outside it', () => {
    const rows = rankGroup([member('a', 40), member('b', 30), member('c', 20), member('d', 18), member('me', 10, true), member('e', 9), member('f', 8), member('g', 7)], 10, 1);
    expect(rows.find((r) => r.me)?.place).toBe(5);
    expect(cellsToPromotion(rows, 1)).toBe(31 - 10); // movers = 2, so beat 30
    const top = rankGroup([member('me', 40, true), member('b', 30), member('c', 20), member('d', 1)], 40, 1);
    expect(cellsToPromotion(top, 1)).toBe(0);
  });
  it('asks for at least half an hour even with a quiet group', () => {
    const rows = rankGroup([member('a', 0), member('b', 0), member('me', 0, true), member('c', 0)], 0, 1);
    expect(cellsToPromotion(rows, 1)).toBe(6);
  });
});

describe('divisions and messages', () => {
  it('moves one step and stays within the ladder', () => {
    expect(divisionAfter(0, 'down')).toBe(0);
    expect(divisionAfter(1, 'up')).toBe(2);
    expect(divisionAfter(4, 'up')).toBe(4);
    expect(divisionAfter(2, 'stay')).toBe(2);
    expect(divisionAt(99).name).toBe('Queen');
  });
  it('writes places the way people say them', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '103rd']);
  });
  it('tells people what happened', () => {
    const up = resultMessage({ week: '2026-11-30', division: 0, rank: 2, size: 18, result: 'up', cells: 40 });
    expect(up.title).toBe('You moved up to Nectar!');
    expect(up.body).toContain('2nd of 18 in Pollen');
    expect(resultMessage({ week: 'w', division: 1, rank: 18, size: 18, result: 'down', cells: 0 }).title).toBe('You dropped to Pollen');
    expect(resultMessage({ week: 'w', division: 1, rank: 9, size: 18, result: 'stay', cells: 1 }).body).toContain('1 cell.');
  });
});
