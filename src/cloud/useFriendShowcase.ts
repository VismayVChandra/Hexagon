import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { loadFriendShowcase } from './cloud';
import { useFriendRows } from './useFriendRows';
import type { FriendShowcase } from './types';
import { useNow } from '../hooks/hooks';
import { demoShowcase } from '../lib/showcase';

/** A friend (from your list) and their showcase: the honey hive and the cars they have built. Simulated friends get a made-up one. */
export function useFriendShowcase(id: string) {
  const now = useNow(true, 20_000);
  const { live, rows } = useFriendRows(now);
  const row = rows.find((r) => r.id === id);
  const [profile, setProfile] = useState<FriendShowcase | null>(null);
  const [error, setError] = useState<string>();
  const rowName = row?.name;

  useEffect(() => {
    let cancelled = false;
    setProfile(null);
    setError(undefined);
    if (!rowName) return;
    if (!live) {
      setProfile(demoShowcase(id, rowName, Date.now()));
      return;
    }
    loadFriendShowcase(id)
      .then((p) => !cancelled && setProfile(p))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : 'Couldn’t load this profile.'));
    return () => {
      cancelled = true;
    };
  }, [id, live, rowName]);

  return { row, live, profile, error, setProfile: setProfile as Dispatch<SetStateAction<FriendShowcase | null>> };
}
