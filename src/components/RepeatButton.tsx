import type { ReactNode } from 'react';
import type { PlayerId } from '../game/players';
import type { ButtonDragHandlers } from '../hooks/usePlayerGestures';
import { PressButton } from './PressButton';

const REPEAT_MS = 500;

interface Props {
  /** Called with the amount to apply: `step` for a tap, `holdStep` repeatedly while held. */
  onStep: (amount: number) => void;
  step: number;
  holdStep?: number;
  /** See PressButton. */
  player?: PlayerId;
  onDrag?: ButtonDragHandlers;
  className?: string;
  'aria-label': string;
  children: ReactNode;
}

/** A button you can tap (applies `step`) or hold (applies `holdStep` repeatedly). */
export function RepeatButton({ onStep, step, holdStep = step * 10, ...rest }: Props) {
  return <PressButton onTap={() => onStep(step)} onHold={() => onStep(holdStep)} repeatMs={REPEAT_MS} {...rest} />;
}
