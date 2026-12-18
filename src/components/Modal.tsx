import { useEffect, type ReactNode } from 'react';
import { isSideways, type Rotation } from '../game/layouts';
import styles from './Modal.module.css';

interface Props {
  title: string;
  onClose: () => void;
  /** Turns the dialog to face a particular player. */
  rotation?: Rotation;
  /** The main action(s); stays visible while the rest of the dialog scrolls. */
  footer?: ReactNode;
  children: ReactNode;
}

export function Modal({ title, onClose, rotation = 0, footer, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className={styles.backdrop} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={`${styles.dialog} ${isSideways(rotation) ? styles.sideways : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <header className={styles.header}>
          <h2>{title}</h2>
          <button className={styles.close} onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <div className={styles.body} data-testid="modal-body">{children}</div>
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </div>
  );
}
