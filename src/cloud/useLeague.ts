import { useEffect, useMemo, useState } from 'react';
import { loadLeague } from './cloud';
import { useFriendRows } from './useFriendRows';
import { useNow } from '../hooks/hooks';
import { board, demoWeekCells, weekCells, type BoardEntry, type BoardRow } from '../lib/league';
import { dayKey, weekStartKey } from '../lib/time';
import { useStore } from '../store/store';

const REFRESH_MS = 60_000;

/** This week's table: you and your friends by honey filled since Monday. Simulated friends get a made-up week. */
export function useLeague(): { live: boolean; rows: BoardRow[]; mine: number; weekStart: string; loading: boolean; error?: string; hasFriends: boolean } {
  const { data } = useStore();
  const now = useNow(true, 20_000);
  const { live, rows: friendRows } = useFriendRows(now);
  const weekStart = weekStartKey(dayKey(now));
  const mine = useMemo(() => weekCells(data.sessions, weekStart), [data.sessions, weekStart]);

  const [remote, setRemote] = useState<BoardEntry[] | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    const load = () =>
      loadLeague(weekStart)
        .then((r) => {
          if (cancelled) return;
          setRemote(r);
          setError(undefined);
        })
        .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : 'Couldn’t load the league.'));
    void load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
  }, [live, weekStart]);

  const name = data.settings.displayName.trim() || 'You';
  const rows = useMemo(() => {
    const friends: BoardEntry[] = live ? (remote ?? []) : friendRows.map((f) => ({ id: f.id, name: f.name, cells: demoWeekCells(f.id, now) }));
    return board({ name, cells: mine }, friends);
  }, [live, remote, friendRows, now, name, mine]);

  return { live, rows, mine, weekStart, loading: live && remote == null && !error, error, hasFriends: friendRows.length > 0 };
}
