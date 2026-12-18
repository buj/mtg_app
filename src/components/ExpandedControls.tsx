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
    <div className={styles.controls} data-testid="expanded-controls">
      <div className={styles.toolbar}>
        <button className={styles.close} onClick={onClose} aria-label="Close player controls">
          ✕
        </button>
      </div>

      {/* Each <section> shares the space with its siblings, and its rows share the
          section's height, so adding or removing sections or rows needs no CSS changes. */}
      <div className={styles.sections}>
        <section className={styles.section} data-testid="counters-section">
          <h3>Counters</h3>
          {COUNTERS.map((c) => (
            <Stepper
              fill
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
    </div>
  );
}
