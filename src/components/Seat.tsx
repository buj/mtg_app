import type { ReactNode } from 'react';
import { isSideways, type Seat as SeatDef } from '../game/layouts';
import styles from './Seat.module.css';

interface Props {
  seat: SeatDef;
  playerId: string;
  children: ReactNode;
}

/** A grid cell whose contents are rotated to face the player sitting there. */
export function Seat({ seat, playerId, children }: Props) {
  return (
    <div
      className={styles.seat}
      data-player-id={playerId}
      style={{
        gridRow: `${seat.row} / span ${seat.rowSpan ?? 1}`,
        gridColumn: `${seat.col} / span ${seat.colSpan ?? 1}`,
      }}
    >
      <div
        className={`${styles.rotor} ${isSideways(seat.rotation) ? styles.sideways : ''}`}
        style={{ transform: `translate(-50%, -50%) rotate(${seat.rotation}deg)` }}
      >
        {children}
      </div>
    </div>
  );
}
