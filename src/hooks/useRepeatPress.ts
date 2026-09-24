import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

const HOLD_DELAY_MS = 500;
const REPEAT_MS = 500;

/**
 * Button handlers: a tap applies `step`; holding applies `holdStep` after a
 * short delay and keeps repeating it until released.
 */
export function useRepeatPress(onStep: (amount: number) => void, step: number, holdStep = step * 10) {
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const active = useRef(false);
  const latest = useRef(onStep);
  useEffect(() => {
    latest.current = onStep;
  });

  const stop = () => {
    window.clearTimeout(timer.current);
    window.clearInterval(timer.current);
    active.current = false;
  };
  useEffect(() => stop, []);

  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      stop();
      active.current = true;
      held.current = false;
      timer.current = window.setTimeout(() => {
        held.current = true;
        latest.current(holdStep);
        timer.current = window.setInterval(() => latest.current(holdStep), REPEAT_MS);
      }, HOLD_DELAY_MS);
    },
    onPointerUp: () => {
      if (active.current && !held.current) latest.current(step);
      stop();
    },
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        latest.current(step);
      }
    },
  };
}
