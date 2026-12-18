import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { PlayerId } from '../game/players';
import { usePressRegistry } from '../state/pressContext';
import styles from './PressButton.module.css';

const HOLD_DELAY_MS = 500;

interface Props {
  /** The button was tapped: lifted on it before the hold delay. */
  onTap: () => void;
  /** The hold delay passed with the button still pressed. Called once, and then every `repeatMs` if that is given. */
  onHold?: () => void;
  repeatMs?: number;
  /**
   * The player whose area this button is in. Touching it then counts as touching
   * that player: if another player is touched at the same time, that is a
   * multi-player touch, and the button does nothing.
   */
  player?: PlayerId;
  className?: string;
  'aria-label': string;
  children: ReactNode;
}

/** One press of the button, while it lasts. */
interface ButtonPress {
  /** False once the press is over, so nothing it left behind can still act. */
  alive: boolean;
  /** Has the hold kicked in (so that lifting is no longer a tap)? */
  held: boolean;
  repeat?: number;
}

function isOver(element: Element, point: { clientX: number; clientY: number }): boolean {
  const r = element.getBoundingClientRect();
  return point.clientX >= r.left && point.clientX <= r.right && point.clientY >= r.top && point.clientY <= r.bottom;
}

/**
 * A button you can tap, or hold. What a hold does is up to the caller: do
 * something once, or keep doing it while held.
 *
 * The pointer itself is held by the press registry, which ends the press however
 * it ends (see PressRegistry). The button's part of a press (the hold timer, the
 * repeat, the pressed look) exists exactly while `press` is set, and is cleaned
 * up by one effect, so nothing can be left running after the press, or after the
 * button itself is gone.
 */
export function PressButton({ onTap, onHold, repeatMs, player, className, children, ...rest }: Props) {
  const registry = usePressRegistry();
  const [press, setPress] = useState<ButtonPress | null>(null);
  const latest = useRef({ onTap, onHold });
  useEffect(() => {
    latest.current = { onTap, onHold };
  });

  // Layout effect: the hold must be in place before the next pointer event arrives.
  useLayoutEffect(() => {
    if (!press) return;
    const hold = window.setTimeout(() => {
      if (!press.alive) return;
      press.held = true;
      const apply = () => latest.current.onHold?.();
      apply();
      if (repeatMs) press.repeat = window.setInterval(apply, repeatMs);
    }, HOLD_DELAY_MS);
    return () => {
      press.alive = false;
      window.clearTimeout(hold);
      window.clearInterval(press.repeat);
    };
  }, [press, repeatMs]);

  const start = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || press) return;
    const p: ButtonPress = { alive: true, held: false };
    const button = e.currentTarget;
    const stop = () => setPress((current) => (current === p ? null : current));
    setPress(p); // before begin(): begin() can end the press straight away
    registry.begin(button, e, player ?? null, {
      // Sliding off the button ends the press.
      moved: (_, event) => !isOver(button, event) && stop(),
      // Another player is being touched too: this is not a press of this button.
      absorbed: stop,
      ended: (_, end, absorbed) => {
        // Lifting the finger on the button, before the hold kicked in, is a tap.
        if (p.alive && !absorbed && !p.held && end.kind === 'released' && isOver(button, end.event)) {
          latest.current.onTap();
        }
        stop();
      },
    });
  };

  return (
    <button
      className={className ? `${styles.pressButton} ${className}` : styles.pressButton}
      data-pressed={press ? '' : undefined}
      onPointerDown={start}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          latest.current.onTap();
        }
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
