import { describeEntry } from '../game/log';
import { useGameDispatch, useGameState } from '../state/context';
import styles from './Dialogs.module.css';
import { Modal } from './Modal';

function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return m >= 60
    ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
    : `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function HistoryDialog({ onClose }: { onClose: () => void }) {
  const { history, startedAt } = useGameState();
  const dispatch = useGameDispatch();

  return (
    <Modal
      title="History"
      onClose={onClose}
      footer={
        <button className={styles.primary} disabled={history.length === 0} onClick={() => dispatch({ type: 'undo' })}>
          Undo last
        </button>
      }
    >
      {history.length === 0 ? (
        <p className={styles.muted}>Nothing has happened yet.</p>
      ) : (
        <ol className={styles.log} reversed>
          {history
            .map((h, i) => (
              <li key={i}>
                <time>{elapsed(h.entry.timestamp - startedAt)}</time>
                {describeEntry(h.entry)}
              </li>
            ))
            .reverse()}
        </ol>
      )}
    </Modal>
  );
}
