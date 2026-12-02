import { describe, expect, it } from 'vitest';
import { toDivisionState } from './divisionState';

describe('reading the class league from the database', () => {
  it('reads not joined, and treats anything odd as not joined', () => {
    expect(toDivisionState({ joined: false, members: 12 })).toEqual({ joined: false, members: 12 });
    expect(toDivisionState(null)).toEqual({ joined: false, members: 0 });
    expect(toDivisionState('nonsense')).toEqual({ joined: false, members: 0 });
  });

  it('reads a group, a last result and the division', () => {
    const s = toDivisionState({
      joined: true,
      division: '2',
      week: '2026-11-30',
      pending: false,
      group: [
        { id: 'a', name: 'Ava', cells: '12', me: false },
        { id: 'b', name: 'Me', cells: 3, me: true },
        { name: 'no id' },
      ],
      last: { week: '2026-11-23', division: 1, rank: 2, size: 18, result: 'up', cells: 40 },
    });
    expect(s).toEqual({
      joined: true,
      division: 2,
      week: '2026-11-30',
      pending: false,
      group: [
        { id: 'a', name: 'Ava', cells: 12, me: false },
        { id: 'b', name: 'Me', cells: 3, me: true },
      ],
      last: { week: '2026-11-23', division: 1, rank: 2, size: 18, result: 'up', cells: 40 },
    });
  });

  it('keeps no group while last week is waiting to be settled, and drops a last result it cannot read', () => {
    const s = toDivisionState({ joined: true, division: 0, week: 'w', pending: true, group: null, last: { week: 'x', result: 'maybe' } });
    expect(s).toMatchObject({ joined: true, pending: true, group: null, last: null });
  });

  it('keeps the division on the ladder', () => {
    expect(toDivisionState({ joined: true, division: 9 })).toMatchObject({ division: 4 });
    expect(toDivisionState({ joined: true, division: -3 })).toMatchObject({ division: 0 });
  });
});
