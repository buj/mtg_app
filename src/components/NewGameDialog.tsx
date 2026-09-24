import { useState } from 'react';
import { layoutsFor, type Layout } from '../game/layouts';
import type { GameSettings } from '../game/types';
import styles from './Dialogs.module.css';
import { Modal } from './Modal';

const PLAYER_COUNTS = [2, 3, 4];
const STARTING_LIFE = [20, 30, 40];

interface Props {
  current: GameSettings;
  onStart: (settings: GameSettings) => void;
  onClose: () => void;
}

function LayoutPreview({ layout }: { layout: Layout }) {
  return (
    <span
      className={styles.preview}
      style={{ gridTemplateRows: `repeat(${layout.rows}, 1fr)`, gridTemplateColumns: `repeat(${layout.cols}, 1fr)` }}
    >
      {layout.seats.map((s, i) => (
        <span
          key={i}
          className={styles.previewSeat}
          style={{ gridRow: `${s.row} / span ${s.rowSpan ?? 1}`, gridColumn: `${s.col} / span ${s.colSpan ?? 1}` }}
        >
          <span style={{ transform: `rotate(${s.rotation}deg)` }}>{i + 1}</span>
        </span>
      ))}
    </span>
  );
}

export function NewGameDialog({ current, onStart, onClose }: Props) {
  const [playerCount, setPlayerCount] = useState(current.playerCount);
  const [layoutId, setLayoutId] = useState(current.layoutId);
  const [startingLife, setStartingLife] = useState(current.startingLife);
  const layouts = layoutsFor(playerCount);
  const layout = layouts.find((l) => l.id === layoutId) ?? layouts[0];

  return (
    <Modal title="New game" onClose={onClose}>
      <fieldset className={styles.field}>
        <legend>Players</legend>
        <div className={styles.segmented}>
          {PLAYER_COUNTS.map((n) => (
            <button key={n} aria-pressed={n === playerCount} onClick={() => setPlayerCount(n)}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend>Seating</legend>
        <div className={styles.layouts}>
          {layouts.map((l) => (
            <button key={l.id} className={styles.layoutOption} aria-pressed={l.id === layout.id} onClick={() => setLayoutId(l.id)}>
              <LayoutPreview layout={l} />
              {l.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend>Starting life</legend>
        <div className={styles.segmented}>
          {STARTING_LIFE.map((n) => (
            <button key={n} aria-pressed={n === startingLife} onClick={() => setStartingLife(n)}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>

      <button className={styles.primary} onClick={() => onStart({ playerCount, layoutId: layout.id, startingLife })}>
        Start game
      </button>
    </Modal>
  );
}
