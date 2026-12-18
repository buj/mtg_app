import { useState, type CSSProperties } from 'react';
import { EFFECT_BY_ID, EFFECTS } from '../game/effects';
import type { Rotation } from '../game/layouts';
import { signed } from '../game/log';
import { PLAYER_LOOK } from '../game/players';
import type { EffectId, PlayerId } from '../game/types';
import { useGameDispatch, useGameState } from '../state/context';
import styles from './Dialogs.module.css';
import { Modal } from './Modal';
import { Stepper } from './Stepper';

interface Props {
  /** The players that were touched; the dialog lets you adjust the selection. */
  initial: PlayerId[];
  rotation: Rotation;
  onClose: () => void;
}

/** Apply one change (life or a counter) to several players at once. */
export function EffectDialog({ initial, rotation, onClose }: Props) {
  const dispatch = useGameDispatch();
  const { players } = useGameState();
  const [selected, setSelected] = useState<PlayerId[]>(initial);
  const [effectId, setEffectId] = useState<EffectId>('life');
  const [delta, setDelta] = useState(EFFECT_BY_ID.life.defaultDelta);
  const effect = EFFECT_BY_ID[effectId];
  // Keep seat order, whichever order the players were toggled in.
  const targets = players.map((p) => p.id).filter((id) => selected.includes(id));

  const toggle = (id: PlayerId) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const choose = (id: EffectId) => {
    setEffectId(id);
    setDelta(EFFECT_BY_ID[id].defaultDelta);
  };

  const apply = () => {
    dispatch({ type: 'applyEffect', playerIds: targets, effect: effectId, delta, timestamp: Date.now() });
    onClose();
  };

  return (
    <Modal
      title="Affect players"
      onClose={onClose}
      rotation={rotation}
      footer={
        <button className={styles.primary} disabled={targets.length === 0 || delta === 0} onClick={apply}>
          Apply {signed(delta)} {effect.label.toLowerCase()} to {targets.length}{' '}
          {targets.length === 1 ? 'player' : 'players'}
        </button>
      }
    >
      <fieldset className={styles.field}>
        <legend>Players</legend>
        <div className={styles.chips}>
          {players.map((p) => (
            <button
              key={p.id}
              className={styles.chipToggle}
              aria-pressed={selected.includes(p.id)}
              style={{ '--chip-color': PLAYER_LOOK[p.id].color } as CSSProperties}
              onClick={() => toggle(p.id)}
            >
              {PLAYER_LOOK[p.id].label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend>Effect</legend>
        <div className={styles.effects}>
          {EFFECTS.map((e) => (
            <button key={e.id} aria-pressed={e.id === effectId} onClick={() => choose(e.id)}>
              {e.symbol} {e.label}
            </button>
          ))}
        </div>
      </fieldset>

      <Stepper
        large
        label="Amount"
        ariaLabel="amount"
        value={signed(delta)}
        step={effect.step}
        onChange={(d) => setDelta((x) => x + d)}
      />
    </Modal>
  );
}
