import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { COUNTERS } from '../game/counters';
import { signed } from '../game/log';
import { PLAYER_LOOK } from '../game/players';
import type { Player, PlayerId } from '../game/types';
import { useGameDispatch } from '../state/context';
import { ExpandedControls } from './ExpandedControls';
import type { ButtonDragHandlers } from '../hooks/usePlayerGestures';
import { RepeatButton } from './RepeatButton';
import styles from './PlayerPanel.module.css';

export type PanelMode = 'normal' | 'compact' | 'expanded';

interface DragHandlers {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onContextMenu: (e: { preventDefault(): void }) => void;
}

interface Props {
  player: Player;
  /** Everyone in the game (in seat order), including this player. */
  players: Player[];
  mode: PanelMode;
  /** Pointer handlers for tap-to-expand and drag-for-commander-damage. */
  dragHandlers: DragHandlers;
  /** Lets the +/- buttons start a commander damage drag too. */
  buttonDrag: ButtonDragHandlers;
  onToggleExpand: () => void;
  /** Open the window to apply an effect to these players. */
  onEffect: (playerIds: PlayerId[]) => void;
  isDropTarget: boolean;
  isDragSource: boolean;
  /** Held down as part of a multi-touch group. */
  isGrouped: boolean;
  /** Picked by the random pick. */
  isPicked: boolean;
}

/** Sum of recent changes to `value`, cleared after a short pause. */
function useRecentDelta(value: number, ms = 2000) {
  const [delta, setDelta] = useState(0);
  const prev = useRef(value);
  useEffect(() => {
    const d = value - prev.current;
    prev.current = value;
    if (d === 0) return;
    setDelta((x) => x + d);
    const t = window.setTimeout(() => setDelta(0), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return delta;
}

export function PlayerPanel(props: Props) {
  const { player, players, mode, dragHandlers, buttonDrag, onToggleExpand, onEffect } = props;
  const dispatch = useGameDispatch();
  const changeLife = (delta: number) => dispatch({ type: 'changeLife', playerId: player.id, delta, timestamp: Date.now() });
  const delta = useRecentDelta(player.life);
  const look = PLAYER_LOOK[player.id];

  const badges = [
    ...COUNTERS.filter((c) => player.counters[c.id] > 0).map((c) => ({
      key: c.id,
      text: `${c.symbol}${player.counters[c.id]}`,
      title: c.label,
      color: undefined as string | undefined,
      pattern: undefined as string | undefined,
    })),
    ...players
      .filter((o) => (player.commanderDamage[o.id] ?? 0) > 0)
      .map((o) => ({
        key: o.id,
        text: `⚔${player.commanderDamage[o.id]}`,
        title: `Commander damage from ${PLAYER_LOOK[o.id].label}${o.id === player.id ? ' (own commander)' : ''}`,
        color: PLAYER_LOOK[o.id].color,
        pattern: PLAYER_LOOK[o.id].pattern,
      })),
  ];

  const classes = [
    styles.panel,
    styles[mode],
    props.isDropTarget && styles.dropTarget,
    props.isDragSource && styles.dragSource,
    props.isGrouped && styles.grouped,
    props.isPicked && styles.picked,
  ]
    .filter(Boolean)
    .join(' ');

  const lifeBlock = (
    <div
      className={styles.center}
      role="button"
      tabIndex={0}
      aria-label={`${look.label}: ${player.life} life. Tap for more, drag to another player for commander damage.`}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onToggleExpand()}
      {...dragHandlers}
    >
      <span className={styles.life} style={{ '--digits': String(player.life).length } as CSSProperties}>
        {player.life}
      </span>
      {badges.length > 0 && (
        <span className={styles.badges}>
          {badges.map((b) => (
            <span key={b.key} className={styles.badge} title={b.title} data-pattern={b.pattern} style={{ '--badge-color': b.color } as CSSProperties}>
              {b.text}
            </span>
          ))}
        </span>
      )}
    </div>
  );

  return (
    <div
      className={classes}
      data-picked={props.isPicked || undefined}
      data-pattern={look.pattern}
      style={{ '--player-color': look.color } as CSSProperties}
    >
      {mode === 'normal' && (
        <RepeatButton
          className={`${styles.side} ${styles.minus}`}
          aria-label={`${look.label} lose 1 life`}
          onStep={(n) => changeLife(-n)}
          step={1}
          player={player.id}
          onDrag={buttonDrag}
        >
          −
        </RepeatButton>
      )}
      {mode !== 'expanded' && lifeBlock}
      {delta !== 0 && mode !== 'expanded' && <span className={styles.delta}>{signed(delta)}</span>}
      {mode === 'normal' && (
        <RepeatButton
          className={`${styles.side} ${styles.plus}`}
          aria-label={`${look.label} gain 1 life`}
          onStep={changeLife}
          step={1}
          player={player.id}
          onDrag={buttonDrag}
        >
          +
        </RepeatButton>
      )}
      {mode === 'expanded' && (
        <ExpandedControls
          player={player}
          opponents={players.filter((p) => p.id !== player.id)}
          onEffect={onEffect}
          onClose={onToggleExpand}
        />
      )}
    </div>
  );
}
