import { useEffect, useState } from 'react';
import type { PlayerId } from '../game/types';

const SHOW_RESULT_MS = 4000;

/**
 * Picks a random player (for whatever the table needs one for) and shows the
 * result for a few seconds. The result is shown at once, with no animation.
 */
export function useRandomPicker() {
  // An object, so that picking the same player again still starts a fresh timer.
  const [picked, setPicked] = useState<{ id: PlayerId } | null>(null);

  // The result is shown only for as long as this effect lives.
  useEffect(() => {
    if (!picked) return;
    const timer = window.setTimeout(() => setPicked(null), SHOW_RESULT_MS);
    return () => window.clearTimeout(timer);
  }, [picked]);

  const pick = (ids: PlayerId[]) => {
    if (ids.length === 0) return;
    setPicked({ id: ids[Math.floor(Math.random() * ids.length)] });
  };

  return { picked: picked?.id ?? null, pick };
}
