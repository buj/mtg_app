import { useState } from 'react';
import type { Rotation } from '../game/layouts';
import { signed } from '../game/log';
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
  const total = target.commanderDamage[source.id] ?? 0;
  // The total when the dialog opened: the editable total may go down to fix a
  // mistake, but the change is always shown against this.
  const [startTotal] = useState(total);

  return (
    <Modal
      title="Commander damage"
      onClose={onClose}
      rotation={rotation}
      footer={
        <button className={styles.primary} onClick={onClose}>
          Done
        </button>
      }
    >
      <p className={styles.matchup}>
        <span className={styles.chip} data-pattern={from.pattern} style={{ backgroundColor: from.color }}>
          {from.label}
        </span>
        <span aria-hidden>→</span>
        <span className={styles.chip} data-pattern={to.pattern} style={{ backgroundColor: to.color }}>
          {to.label}
        </span>
      </p>
      {source.id === target.id && <p className={styles.muted}>{to.label}&rsquo;s own commander</p>}
      <Stepper
        large
        label="Total"
        value={total}
        onChange={(delta) =>
          dispatch({ type: 'commanderDamage', sourceId: source.id, targetId: target.id, delta, timestamp: Date.now() })
        }
      />
      <p className={styles.change} aria-live="polite">
        Change: <strong>{signed(total - startTotal)}</strong> (was {startTotal})
      </p>
      <p className={styles.muted}>
        {to.label} is at {target.life} life
      </p>
    </Modal>
  );
}
