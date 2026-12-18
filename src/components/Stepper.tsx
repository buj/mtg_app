import type { ReactNode } from 'react';
import { RepeatButton } from './RepeatButton';
import styles from './Stepper.module.css';

interface Props {
  label: ReactNode;
  value: ReactNode;
  onChange: (delta: number) => void;
  step?: number;
  /** How much one repeat of a held button changes the value; default five taps' worth. */
  holdStep?: number;
  /** What the buttons change, for screen readers; defaults to a text `label`. */
  ariaLabel?: string;
  large?: boolean;
  /** Grow to the height of the grid row it sits in (buttons scale up to a limit). */
  fill?: boolean;
}

export function Stepper({ label, ariaLabel, value, onChange, step = 1, holdStep = step * 5, large, fill }: Props) {
  const name = ariaLabel ?? (typeof label === 'string' ? label : 'value');
  return (
    <div className={[styles.row, large && styles.large, fill && styles.fill].filter(Boolean).join(' ')}>
      <span className={styles.label}>{label}</span>
      <RepeatButton
        className={styles.btn}
        aria-label={`Decrease ${name}`}
        onStep={(n) => onChange(-n)}
        step={step}
        holdStep={holdStep}
      >
        −
      </RepeatButton>
      <output className={styles.value}>{value}</output>
      <RepeatButton
        className={styles.btn}
        aria-label={`Increase ${name}`}
        onStep={onChange}
        step={step}
        holdStep={holdStep}
      >
        +
      </RepeatButton>
    </div>
  );
}
