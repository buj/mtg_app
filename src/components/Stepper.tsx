import type { ReactNode } from 'react';
import { useRepeatPress } from '../hooks/useRepeatPress';
import styles from './Stepper.module.css';

interface Props {
  label: ReactNode;
  value: ReactNode;
  onChange: (delta: number) => void;
  step?: number;
  /** Highlight the value, e.g. when it has reached a lethal amount. */
  danger?: boolean;
  large?: boolean;
}

export function Stepper({ label, value, onChange, step = 1, danger, large }: Props) {
  const minus = useRepeatPress((n) => onChange(-n), step, step * 5);
  const plus = useRepeatPress(onChange, step, step * 5);
  const name = typeof label === 'string' ? label : 'value';
  return (
    <div className={`${styles.row} ${large ? styles.large : ''}`}>
      <span className={styles.label}>{label}</span>
      <button className={styles.btn} aria-label={`Decrease ${name}`} {...minus}>
        −
      </button>
      <output className={`${styles.value} ${danger ? styles.danger : ''}`}>{value}</output>
      <button className={styles.btn} aria-label={`Increase ${name}`} {...plus}>
        +
      </button>
    </div>
  );
}
