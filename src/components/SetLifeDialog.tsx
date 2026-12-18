import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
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

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

/** Add a digit, unless that would make the number too long. */
function withDigit(text: string, digit: string): string {
  const next = text === '0' ? digit : text === '-0' ? `-${digit}` : text + digit;
  return LIFE_TEXT.test(next) ? next : text;
}

const negated = (text: string) => (text.startsWith('-') ? text.slice(1) : `-${text}`);

/**
 * Type in a life total, for when it is too far from the current one to tap there.
 *
 * The number pad is part of the dialog, rather than the device's keyboard,
 * because a web page cannot turn the device's keyboard: this way it faces the
 * player along with the rest of the dialog.
 */
export function SetLifeDialog({ player, rotation, onClose }: Props) {
  const dispatch = useGameDispatch();
  const [text, setText] = useState(String(player.life));
  // Until something is typed, the shown total is the current one, and the first
  // digit replaces it (as in a calculator).
  const [fresh, setFresh] = useState(true);
  const valid = LIFE_TEXT.test(text);
  const life = Number(text) || 0; // `|| 0` turns -0 into 0
  const entry = useRef<HTMLDivElement>(null);
  useEffect(() => entry.current?.focus(), []);

  const press = (digit: string) => {
    setText(withDigit(fresh ? '' : text, digit));
    setFresh(false);
  };
  const backspace = () => {
    setText(fresh ? '' : text.slice(0, -1));
    setFresh(false);
  };
  const changeSign = () => {
    setText(negated(text));
    setFresh(false);
  };
  const apply = () => {
    if (!valid) return;
    dispatch({ type: 'setLife', playerId: player.id, life, timestamp: Date.now() });
    onClose();
  };

  // A physical keyboard works too (the pad's own buttons keep their own Enter/Space).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') backspace();
    else if (e.key === '-') changeSign();
    else if (e.key === 'Enter') apply();
    else return;
    e.preventDefault();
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
      <div ref={entry} className={styles.lifeEntry} tabIndex={-1} onKeyDown={onKeyDown}>
        <div className={styles.lifeRow}>
          <output className={styles.lifeDisplay} aria-label="Life total" data-fresh={fresh ? '' : undefined}>
            {text || '—'}
          </output>
          <button className={styles.padKey} aria-label="Change sign" onClick={changeSign}>
            ±
          </button>
          <button className={styles.padKey} aria-label="Backspace" onClick={backspace}>
            ⌫
          </button>
        </div>
        <div className={styles.pad}>
          {DIGITS.map((d) => (
            <button key={d} className={styles.padKey} onClick={() => press(d)}>
              {d}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
