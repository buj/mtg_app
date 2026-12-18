import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { leasePointer } from '../hooks/pointerLease';

const HOLD_DELAY_MS = 500;
const REPEAT_MS = 500;

interface Props {
  /** Called with the amount to apply: `step` for a tap, `holdStep` repeatedly while held. */
  onStep: (amount: number) => void;
  step: number;
  holdStep?: number;
  className?: string;
  'aria-label': string;
  children: ReactNode;
}

function isOver(element: Element, point: { clientX: number; clientY: number }): boolean {
  const r = element.getBoundingClientRect();
  return point.clientX >= r.left && point.clientX <= r.right && point.clientY >= r.top && point.clientY <= r.bottom;
}

/**
 * A button you can tap (applies `step`) or hold (applies `holdStep` repeatedly).
 *
 * A press is a scoped resource: it exists exactly while `press` is set. Setting it
 * acquires the hold timer and a lease on the pointer; leaving it (or the button
 * going away) releases both, in the effect's cleanup, whatever the cause. There is
 * no separate "release" code path that could be skipped, so the button cannot be
 * left pressed, and nothing keeps repeating after it.
 */
export function RepeatButton({ onStep, step, holdStep = step * 10, className, children, ...rest }: Props) {
  const [press, setPress] = useState<{ pointerId: number } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const latest = useRef({ onStep, step, holdStep });
  useEffect(() => {
    latest.current = { onStep, step, holdStep };
  });

  // Layout effect: the hold must be in place before the next pointer event arrives.
  useLayoutEffect(() => {
    const button = ref.current;
    if (!press || !button) return;
    let held = false;
    let repeat: number | undefined;
    const hold = window.setTimeout(() => {
      held = true;
      const apply = () => latest.current.onStep(latest.current.holdStep);
      apply();
      repeat = window.setInterval(apply, REPEAT_MS);
    }, HOLD_DELAY_MS);
    const lease = leasePointer(button, press.pointerId, (end) => {
      // Lifting the finger on the button, before the hold kicked in, is a tap.
      if (end.kind === 'released' && !held && isOver(button, end.event)) latest.current.onStep(latest.current.step);
      setPress(null);
    });
    return () => {
      window.clearTimeout(hold);
      window.clearInterval(repeat);
      lease();
    };
  }, [press]);

  return (
    <button
      ref={ref}
      className={className}
      data-pressed={press ? '' : undefined}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        if (e.button === 0 && !press) setPress({ pointerId: e.pointerId });
      }}
      // Sliding off the button ends the press.
      onPointerMove={(e: PointerEvent<HTMLButtonElement>) => {
        if (press?.pointerId === e.pointerId && !isOver(e.currentTarget, e)) setPress(null);
      }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          latest.current.onStep(latest.current.step);
        }
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
