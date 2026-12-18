import type { Rotation } from '../game/layouts';
import { PLAYER_LOOK } from '../game/players';
import type { Player } from '../game/types';
import { useGameDispatch } from '../state/context';
import styles from './Dialogs.module.css';
import { Modal } from './Modal';
import { Stepper } from './Stepper';

interface Props {
  source: Player;
  target: Player;
  rotation: Rotation;
  onClose: () => void;
}

export function CommanderDamageDialog({ source, target, rotation, onClose }: Props) {
  const dispatch = useGameDispatch();
  const from = PLAYER_LOOK[source.id];
  const to = PLAYER_LOOK[target.id];

  return (
    <Modal title="Commander damage" onClose={onClose} rotation={rotation}>
      <p className={styles.matchup}>
        <span className={styles.chip} style={{ background: from.color }}>
          {from.label}
        </span>
        <span aria-hidden>→</span>
        <span className={styles.chip} style={{ background: to.color }}>
          {to.label}
        </span>
      </p>
      <Stepper
        large
        label="Total"
        value={target.commanderDamage[source.id] ?? 0}
        onChange={(delta) =>
          dispatch({ type: 'commanderDamage', sourceId: source.id, targetId: target.id, delta, timestamp: Date.now() })
        }
      />
      <p className={styles.muted}>
        {to.label} is at {target.life} life
      </p>
      <button className={styles.primary} onClick={onClose}>
        Done
      </button>
    </Modal>
  );
}
