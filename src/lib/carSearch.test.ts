import { describe, expect, it } from 'vitest';
import { searchCars, isSearching } from './carSearch';

const ids = (q: string) => searchCars(q).map((c) => c.id);

describe('car search', () => {
  it('finds a car by model, brand or both, in any case', () => {
    expect(ids('jesko')).toEqual(['koenigsegg-jesko']);
    expect(ids('KOENIGSEGG')).toEqual(['koenigsegg-jesko']);
    expect(ids('Seltos')).toEqual(['kia-seltos']);
    expect(ids('bmw x5')).toEqual(['bmw-x5']);
    expect(ids('x5 bmw')).toEqual(['bmw-x5']);
  });

  it('ignores accents, spaces and punctuation', () => {
    expect(ids('huracan')).toEqual(['lamborghini-huracan']);
    expect(ids('citroen')).toContain('citroen-2cv');
    expect(ids('wagonr')).toEqual(['maruti-wagon-r']);
    expect(ids('t.50')).toContain('gordon-murray-t-50');
  });

  it('matches part of a word, so searching can start as soon as you type', () => {
    expect(ids('jes')).toContain('koenigsegg-jesko');
    expect(ids('lambo')).toContain('lamborghini-huracan');
    expect(ids('lamborg').length).toBeGreaterThan(3);
  });

  it('also finds by tier name and body style', () => {
    expect(ids('hypercar')).toContain('koenigsegg-jesko');
    expect(ids('hypercar')).not.toContain('maruti-alto');
    expect(ids('starter suv')).toContain('kia-seltos');
  });

  it('lists results brand A to Z, and nothing for an empty search', () => {
    const r = searchCars('ferrari').map((c) => c.model);
    expect(r).toEqual([...r].sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })));
    expect(searchCars('')).toEqual([]);
    expect(searchCars('   ')).toEqual([]);
    expect(searchCars('zzzz')).toEqual([]);
    expect(isSearching('  ')).toBe(false);
    expect(isSearching('a')).toBe(true);
  });
});
