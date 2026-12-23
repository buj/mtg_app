import { useState, type CSSProperties } from 'react';
import { EFFECT_CHOICE_BY_ID, EFFECT_CHOICES, type EffectChoiceId } from '../game/effects';
import type { Rotation } from '../game/layouts';
import { signed } from '../game/log';
import { PLAYER_LOOK } from '../game/players';
import type { PlayerId } from '../game/types';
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

/** Apply one change (damage, life or a counter) to several players at once. */
export function EffectDialog({ initial, rotation, onClose }: Props) {
  const dispatch = useGameDispatch();
  const { players } = useGameState();
  const [selected, setSelected] = useState<PlayerId[]>(initial);
  const [choiceId, setChoiceId] = useState<EffectChoiceId>('damage');
  const choice = EFFECT_CHOICE_BY_ID[choiceId];
  const [amount, setAmount] = useState(choice.defaultAmount);
  // Keep seat order, whichever order the players were toggled in.
  const targets = players.map((p) => p.id).filter((id) => selected.includes(id));

  const toggle = (id: PlayerId) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const choose = (id: EffectChoiceId) => {
    setChoiceId(id);
    setAmount(EFFECT_CHOICE_BY_ID[id].defaultAmount);
  };

  const apply = () => {
    const { effect, delta } = choice.change(amount);
    dispatch({ type: 'applyEffect', playerIds: targets, effect, delta, timestamp: Date.now() });
    onClose();
  };

  // "3 damage", "−1 life", "+2 poison"
  const summary = choiceId === 'damage' ? `${amount} damage` : `${signed(amount)} ${choice.label.toLowerCase()}`;

  return (
    <Modal
      title="Affect players"
      onClose={onClose}
      rotation={rotation}
      footer={
        <button className={styles.primary} disabled={targets.length === 0 || amount === 0} onClick={apply}>
          Apply {summary} to {targets.length}{' '}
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
              data-pattern={PLAYER_LOOK[p.id].pattern}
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
          {EFFECT_CHOICES.map((e) => (
            <button key={e.id} aria-pressed={e.id === choiceId} onClick={() => choose(e.id)}>
              {e.symbol} {e.label}
            </button>
          ))}
        </div>
      </fieldset>

      <Stepper
        large
        label="Amount"
        ariaLabel="amount"
        value={choice.signed ? signed(amount) : amount}
        step={choice.step}
        // Damage can never be negative.
        onChange={(d) => setAmount((x) => Math.max(choice.minAmount ?? -Infinity, x + d))}
      />
    </Modal>
  );
}
