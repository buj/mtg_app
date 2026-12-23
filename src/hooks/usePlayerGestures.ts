import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { PLAYER_IDS, type PlayerId } from '../game/players';
import { usePressRegistry } from '../state/pressContext';
import type { LeaseEnd } from './pointerLease';
import type { Touch } from './pressRegistry';

/** Movement (px) before a press counts as a drag rather than a tap. */
export const DRAG_THRESHOLD = 12;
/** How long a press must stay put to count as a hold. */
const LONG_PRESS_MS = 600;

export interface DragState {
  fromId: PlayerId;
  start: { x: number; y: number };
  current: { x: number; y: number };
  /** The player under the finger; the dragging player themself for their own commander. */
  targetId: PlayerId | null;
}

/** How a +/- button reports a press that turned into a drag, so it can act like a drag from the life total. */
export interface ButtonDragHandlers {
  moved: (touch: Touch) => void;
  cancelled: () => void;
  ended: (touch: Touch, end: LeaseEnd, absorbed: boolean) => void;
}

export interface GestureCallbacks {
  /** A quick press on a player's life total. */
  onTap: (playerId: PlayerId) => void;
  /** A press on a player's life total that stayed put for a while. */
  onHold: (playerId: PlayerId) => void;
  /** A drag from one player's section to another's, or one that ends in the same section (own commander). */
  onCommanderDrag: (fromId: PlayerId, toId: PlayerId) => void;
  /** Several players were touched at once; listed in the order they were touched. */
  onGroup: (playerIds: PlayerId[]) => void;
}

/** What this surface knows about one press on it. */
interface SurfacePress {
  playerId: PlayerId;
  dragging: boolean;
  held: boolean;
  timer: number | undefined;
}

/** The player whose section is under a screen point (sections carry data-player-id). */
function playerAt(x: number, y: number): PlayerId | null {
  const id = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-player-id]')?.dataset.playerId;
  return PLAYER_IDS.find((p) => p === id) ?? null;
}

/**
 * Touch gestures on the players' life totals:
 * - tap: expand the player;
 * - hold: type in a life total;
 * - drag to another player (or end the drag in your own section): commander damage;
 * - touch two or more players at once, then lift: act on all of them (decided by
 *   the press registry, which also counts touches on the +/- buttons).
 */
export function usePlayerGestures(callbacks: GestureCallbacks) {
  const registry = usePressRegistry();
  const group = useSyncExternalStore(registry.subscribe, registry.getGroup);
  const [drag, setDrag] = useState<DragState | null>(null);
  const surfaces = useRef(new Map<number, SurfacePress>());
  const latest = useRef(callbacks);
  useEffect(() => {
    latest.current = callbacks;
  });

  useEffect(() => {
    const clearHandler = registry.setGroupHandler((players) => latest.current.onGroup(players));
    const held = surfaces.current;
    return () => {
      clearHandler();
      held.forEach((s) => window.clearTimeout(s.timer));
      held.clear();
    };
  }, [registry]);

  const bind = (playerId: PlayerId) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      // A second finger on the same life total adds nothing.
      if ([...surfaces.current.values()].some((s) => s.playerId === playerId)) return;
      const pointerId = e.pointerId;
      const press: SurfacePress = { playerId, dragging: false, held: false, timer: undefined };
      surfaces.current.set(pointerId, press);
      press.timer = window.setTimeout(() => {
        press.held = true;
        latest.current.onHold(playerId);
      }, LONG_PRESS_MS);
      registry.begin(e.currentTarget, e, playerId, {
        moved: (touch) => {
          if (press.held) return;
          if (!press.dragging && Math.hypot(touch.x - touch.origin.x, touch.y - touch.origin.y) < DRAG_THRESHOLD) return;
          press.dragging = true;
          window.clearTimeout(press.timer); // moving is not holding
          setDrag({
            fromId: playerId,
            start: touch.origin,
            current: { x: touch.x, y: touch.y },
            targetId: playerAt(touch.x, touch.y),
          });
        },
        // Another player is being touched too: no tap, hold or drag from this one.
        absorbed: () => {
          window.clearTimeout(press.timer);
          setDrag(null);
        },
        ended: (_, end, absorbed) => {
          window.clearTimeout(press.timer);
          surfaces.current.delete(pointerId);
          setDrag(null);
          if (absorbed || press.held || end.kind !== 'released') return;
          if (!press.dragging) {
            latest.current.onTap(playerId);
            return;
          }
          const target = playerAt(end.event.clientX, end.event.clientY);
          if (target) latest.current.onCommanderDrag(playerId, target);
        },
      });
    },
    // A long press must not bring up the browser's context menu.
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  });

  /** Lets a +/- button hand its press over once it moves far enough to be a drag. */
  const bindButton = (playerId: PlayerId): ButtonDragHandlers => ({
    moved: (touch) =>
      setDrag({
        fromId: playerId,
        start: touch.origin,
        current: { x: touch.x, y: touch.y },
        targetId: playerAt(touch.x, touch.y),
      }),
    cancelled: () => setDrag(null),
    ended: (_, end, absorbed) => {
      setDrag(null);
      if (absorbed || end.kind !== 'released') return;
      const target = playerAt(end.event.clientX, end.event.clientY);
      if (target) latest.current.onCommanderDrag(playerId, target);
    },
  });

  return { drag, group, bind, bindButton };
}
