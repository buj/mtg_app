import { describeEntry } from '../game/log';
import { useGameDispatch, useGameState } from '../state/context';
import styles from './Dialogs.module.css';
import { Modal } from './Modal';

interface Props {
  onNewGame: () => void;
  onPickRandom: () => void;
  onHistory: () => void;
  onClose: () => void;
}

export function GameMenu({ onNewGame, onPickRandom, onHistory, onClose }: Props) {
  const { history, players } = useGameState();
  const dispatch = useGameDispatch();
  const last = history.at(-1);

  return (
    <Modal title="Menu" onClose={onClose}>
      <div className={styles.menu}>
        <button onClick={onNewGame}>New game…</button>
        <button onClick={onPickRandom}>Pick random player</button>
        <button disabled={!last} onClick={() => dispatch({ type: 'undo' })}>
          Undo
          {last && <small>{describeEntry(last.entry, players)}</small>}
        </button>
        <button onClick={onHistory}>History</button>
      </div>
    </Modal>
  );
}
