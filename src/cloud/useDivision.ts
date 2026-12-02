import { useEffect, useMemo } from 'react';
import { syncLeague, useCloud } from './cloud';
import type { DivisionResult } from './types';
import { useNow } from '../hooks/hooks';
import { cellsToPromotion, divisionAt, moversFor, rankGroup, type Division, type DivisionRow } from '../lib/division';
import { weekCells } from '../lib/league';
import { dayKey, weekStartKey } from '../lib/time';
import { useStore } from '../store/store';

const REFRESH_MS = 60_000;

export interface DivisionView {
  /** What the card should show: nothing, a sign-in prompt, a join prompt, a wait, or the group table. */
  kind: 'hidden' | 'signed-out' | 'loading' | 'join' | 'pending' | 'group';
  division: Division;
  next: Division | null;
  rows: DivisionRow[];
  me: DivisionRow | null;
  movers: number;
  toPromotion: number;
  last: DivisionResult | null;
  members: number;
}

/** The class league as the screens need it: my division, my group ranked with my own count up to date, and where I stand. */
export function useDivision(active = true): DivisionView {
  const cloud = useCloud();
  const { data } = useStore();
  const now = useNow(true, 60_000);
  const mine = useMemo(() => weekCells(data.sessions, weekStartKey(dayKey(now))), [data.sessions, now]);
  const phase = cloud.phase;
  const league = cloud.league;

  // While the league screen is open, ask the server again every minute so the table stays fresh.
  useEffect(() => {
    if (!active || phase !== 'signed-in') return;
    void syncLeague(true);
    const t = window.setInterval(() => document.visibilityState === 'visible' && void syncLeague(true), REFRESH_MS);
    return () => window.clearInterval(t);
  }, [active, phase]);

  return useMemo<DivisionView>(() => {
    const division = divisionAt(league?.joined ? league.division : 0);
    const base = { division, next: league?.joined && league.division < 4 ? divisionAt(league.division + 1) : null, rows: [] as DivisionRow[], me: null, movers: 0, toPromotion: 0, last: null, members: 0 };
    if (phase === 'off' || phase === 'starting') return { kind: 'hidden', ...base };
    if (phase !== 'signed-in') return { kind: 'signed-out', ...base };
    if (!league) return { kind: 'loading', ...base };
    if (!league.joined) return { kind: 'join', ...base, members: league.members };
    if (!league.group) return { kind: league.pending ? 'pending' : 'loading', ...base, last: league.last };
    const idx = league.division;
    const rows = rankGroup(league.group, mine, idx);
    return { kind: 'group', ...base, rows, me: rows.find((r) => r.me) ?? null, movers: moversFor(rows.length), toPromotion: cellsToPromotion(rows, idx), last: league.last };
  }, [phase, league, mine]);
}
