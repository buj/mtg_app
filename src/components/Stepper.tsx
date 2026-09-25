import type { ReactNode } from 'react';
import { useRepeatPress } from '../hooks/useRepeatPress';
import styles from './Stepper.module.css';

interface Props {
  label: ReactNode;
  value: ReactNode;
  onChange: (delta: number) => void;
  step?: number;
  /** What the buttons change, for screen readers; defaults to a text `label`. */
  ariaLabel?: string;
  large?: boolean;
}

export function Stepper({ label, ariaLabel, value, onChange, step = 1, large }: Props) {
  const minus = useRepeatPress((n) => onChange(-n), step, step * 5);
  const plus = useRepeatPress(onChange, step, step * 5);
  const name = ariaLabel ?? (typeof label === 'string' ? label : 'value');
  return (
    <div className={`${styles.row} ${large ? styles.large : ''}`}>
      <span className={styles.label}>{label}</span>
      <button className={styles.btn} aria-label={`Decrease ${name}`} {...minus}>
        −
      </button>
      <output className={styles.value}>{value}</output>
      <button className={styles.btn} aria-label={`Increase ${name}`} {...plus}>
        +
      </button>
    </div>
  );
}
