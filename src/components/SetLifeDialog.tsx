import { useState } from 'react';
import type { Rotation } from '../game/layouts';
import { PLAYER_LOOK } from '../game/players';
import type { Player } from '../game/types';
import { useGameDispatch } from '../state/context';
import styles from './Dialogs.module.css';
import { Modal } from './Modal';

interface Props {
  player: Player;
  rotation: Rotation;
  onClose: () => void;
}

/** A whole number, optionally negative, short enough to be safe. */
const LIFE_TEXT = /^-?\d{1,9}$/;

/** Type in a life total, for when it is too far from the current one to tap there. */
export function SetLifeDialog({ player, rotation, onClose }: Props) {
  const dispatch = useGameDispatch();
  const [text, setText] = useState(String(player.life));
  const valid = LIFE_TEXT.test(text);
  const life = Number(text);

  const apply = () => {
    if (!valid) return;
    dispatch({ type: 'setLife', playerId: player.id, life, timestamp: Date.now() });
    onClose();
  };

  return (
    <Modal
      title="Set life total"
      onClose={onClose}
      rotation={rotation}
      footer={
        <button className={styles.primary} disabled={!valid} onClick={apply}>
          Set {PLAYER_LOOK[player.id].label} to {valid ? life : '…'}
        </button>
      }
    >
      <div className={styles.lifeEntry}>
        <input
          className={styles.lifeInput}
          aria-label="Life total"
          // A text field (with a numeric keyboard) so a minus sign can be typed, and the value stays exact.
          type="text"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setText(e.target.value.trim())}
          onKeyDown={(e) => e.key === 'Enter' && apply()}
        />
        <button
          className={styles.signToggle}
          aria-label="Change sign"
          onClick={() => setText((t) => (t.startsWith('-') ? t.slice(1) : t === '' ? '-' : `-${t}`))}
        >
          ±
        </button>
      </div>
      <p className={styles.muted}>
        {valid ? `Currently ${player.life}; this changes it by ${life - player.life >= 0 ? '+' : '−'}${Math.abs(life - player.life)}.` : 'Enter a whole number.'}
      </p>
    </Modal>
  );
}
