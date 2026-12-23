import { COUNTERS } from '../game/counters';
import { EFFECT_CHOICE_BY_ID } from '../game/effects';
import type { Player, PlayerId } from '../game/types';
import { useGameDispatch } from '../state/context';
import styles from './ExpandedControls.module.css';
import { PressButton } from './PressButton';
import { Stepper } from './Stepper';

interface Props {
  player: Player;
  /** The other players. */
  opponents: Player[];
  /** Open the window to apply an effect to these players. */
  onEffect: (playerIds: PlayerId[]) => void;
  onClose: () => void;
}

/** The player's life and counters. Commander damage is handled on the main screen. */
export function ExpandedControls({ player, opponents, onEffect, onClose }: Props) {
  const dispatch = useGameDispatch();

  const impactTremors = () => {
    // 1 damage to each other player.
    const { effect, delta } = EFFECT_CHOICE_BY_ID.damage.change(1);
    dispatch({ type: 'applyEffect', playerIds: opponents.map((o) => o.id), effect, delta, timestamp: Date.now(), mergeable: true });
  };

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
        <section className={styles.section} data-testid="life-section">
          <h3>Life</h3>
          <Stepper
            fill
            label="Life"
            value={player.life}
            holdStep={10}
            onChange={(delta) =>
              dispatch({ type: 'changeLife', playerId: player.id, delta, timestamp: Date.now() })
            }
          />
          <PressButton
            className={styles.action}
            aria-label="Impact Tremors: 1 damage to each other player"
            onTap={impactTremors}
            onHold={() => onEffect(opponents.map((o) => o.id))}
          >
            Impact Tremors
            <small>1 damage to each other player · hold for more</small>
          </PressButton>
        </section>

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
