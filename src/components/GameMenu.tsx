import styles from './Dialogs.module.css';
import { Modal } from './Modal';

interface Props {
  onNewGame: () => void;
  onPickRandom: () => void;
  onHistory: () => void;
  onClose: () => void;
}

export function GameMenu({ onNewGame, onPickRandom, onHistory, onClose }: Props) {
  return (
    <Modal title="Menu" onClose={onClose}>
      <div className={styles.menu}>
        <button onClick={onNewGame}>New game…</button>
        <button onClick={onPickRandom}>Pick random player</button>
        <button onClick={onHistory}>History</button>
      </div>
    </Modal>
  );
}
