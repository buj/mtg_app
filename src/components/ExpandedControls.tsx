import { COUNTERS } from '../game/counters';
import type { Player } from '../game/types';
import { useGameDispatch } from '../state/context';
import styles from './ExpandedControls.module.css';
import { Stepper } from './Stepper';

interface Props {
  player: Player;
  onClose: () => void;
}

/** The player's counters. Life and commander damage are handled on the main screen. */
export function ExpandedControls({ player, onClose }: Props) {
  const dispatch = useGameDispatch();

  return (
    <div className={styles.controls}>
      <div className={styles.toolbar}>
        <button className={styles.close} onClick={onClose} aria-label="Close player controls">
          ✕
        </button>
      </div>

      <section className={styles.section}>
        <h3>Counters</h3>
        {COUNTERS.map((c) => (
          <Stepper
            key={c.id}
            label={`${c.symbol} ${c.label}`}
            value={player.counters[c.id]}
            step={c.step}
            onChange={(delta) =>
              dispatch({
                type: 'changeCounter',
                playerId: player.id,
                counter: c.id,
                delta,
                timestamp: Date.now(),
              })
            }
          />
        ))}
      </section>
    </div>
  );
}
