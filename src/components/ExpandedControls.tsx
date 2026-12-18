import { COUNTERS } from '../game/counters';
import { PLAYER_LOOK } from '../game/players';
import type { Player } from '../game/types';
import { useGameDispatch } from '../state/context';
import styles from './ExpandedControls.module.css';
import { Stepper } from './Stepper';

interface Props {
  player: Player;
  /** Everyone in the game (in seat order), including this player. */
  players: Player[];
  onClose: () => void;
}

export function ExpandedControls({ player, players, onClose }: Props) {
  const dispatch = useGameDispatch();
  const now = () => Date.now();

  return (
    <div className={styles.controls}>
      <div className={styles.toolbar}>
        <button className={styles.close} onClick={onClose} aria-label="Close player controls">
          ✕
        </button>
      </div>

      <section className={styles.section}>
        <Stepper
          large
          label="Life"
          value={player.life}
          onChange={(delta) => dispatch({ type: 'changeLife', playerId: player.id, delta, timestamp: now() })}
        />
        <button
          className={styles.action}
          onClick={() => dispatch({ type: 'impactTremors', playerId: player.id, amount: 1, timestamp: now() })}
        >
          Each opponent loses 1
        </button>
      </section>

      <section className={styles.section}>
        <h3>Counters</h3>
        {COUNTERS.map((c) => (
          <Stepper
            key={c.id}
            label={`${c.symbol} ${c.label}`}
            value={player.counters[c.id]}
            step={c.step}
            onChange={(delta) =>
              dispatch({ type: 'changeCounter', playerId: player.id, counter: c.id, delta, timestamp: now() })
            }
          />
        ))}
      </section>

      <section className={styles.section}>
        <h3>Commander damage taken</h3>
        {players.map((o) => {
          const look = PLAYER_LOOK[o.id];
          const own = o.id === player.id ? ' (own)' : '';
          return (
            <Stepper
              key={o.id}
              label={
                <span className={styles.opponent}>
                  <span className={styles.swatch} style={{ background: look.color }} />
                  {look.label}
                  {own}
                </span>
              }
              ariaLabel={`commander damage from ${look.label}${own}`}
              value={player.commanderDamage[o.id] ?? 0}
              onChange={(delta) =>
                dispatch({ type: 'commanderDamage', sourceId: o.id, targetId: player.id, delta, timestamp: now() })
              }
            />
          );
        })}
        <p className={styles.hint}>Tip: drag from one life total to another to deal commander damage.</p>
      </section>
    </div>
  );
}
