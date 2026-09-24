import { COMMANDER_DAMAGE_LETHAL } from '../game/counters';
import type { Rotation } from '../game/layouts';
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
  const total = target.commanderDamage[source.id] ?? 0;

  return (
    <Modal title="Commander damage" onClose={onClose} rotation={rotation}>
      <p className={styles.matchup}>
        <span className={styles.chip} style={{ background: source.color }}>
          {source.name}
        </span>
        <span aria-hidden>→</span>
        <span className={styles.chip} style={{ background: target.color }}>
          {target.name}
        </span>
      </p>
      <Stepper
        large
        label="Total"
        value={total}
        danger={total >= COMMANDER_DAMAGE_LETHAL}
        onChange={(delta) =>
          dispatch({ type: 'commanderDamage', sourceId: source.id, targetId: target.id, delta, at: Date.now() })
        }
      />
      <p className={styles.muted}>
        {target.name} is at {target.life} life
        {total >= COMMANDER_DAMAGE_LETHAL && ' — lethal commander damage!'}
      </p>
      <button className={styles.primary} onClick={onClose}>
        Done
      </button>
    </Modal>
  );
}
