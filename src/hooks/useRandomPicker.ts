import { useEffect, useRef, useState } from 'react';
import type { PlayerId } from '../game/types';

const SHOW_RESULT_MS = 4000;

/**
 * Picks a random player with a short "roulette" animation: the highlight
 * travels around the table, slowing down, and stops on the chosen player.
 */
export function useRandomPicker() {
  const [highlight, setHighlight] = useState<PlayerId | null>(null);
  const [chosen, setChosen] = useState<PlayerId | null>(null);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const pick = (ids: PlayerId[]) => {
    if (ids.length === 0) return;
    clear();
    setChosen(null);
    const winner = Math.floor(Math.random() * ids.length);
    const steps = 2 * ids.length + winner + 1;
    let t = 0;
    for (let i = 0; i < steps; i++) {
      t += 70 + 12 * i;
      const id = ids[i % ids.length];
      timers.current.push(window.setTimeout(() => setHighlight(id), t));
    }
    timers.current.push(
      window.setTimeout(() => setChosen(ids[winner]), t),
      window.setTimeout(() => {
        setHighlight(null);
        setChosen(null);
      }, t + SHOW_RESULT_MS),
    );
  };

  return { highlight, chosen, pick };
}
