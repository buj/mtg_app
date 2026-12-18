import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { PLAYER_IDS, type PlayerId } from '../game/players';
import { leasePointer, type LeaseEnd } from './pointerLease';

/** Movement (px) before a press counts as a drag rather than a tap. */
const DRAG_THRESHOLD = 12;

export interface DragState {
  fromId: PlayerId;
  start: { x: number; y: number };
  current: { x: number; y: number };
  /** The player under the finger; the dragging player themself for their own commander. */
  targetId: PlayerId | null;
}

export interface GestureCallbacks {
  /** A quick press on a player's life total. */
  onTap: (playerId: PlayerId) => void;
  /** A drag from one player's section to another's, or one that ends in the same section (own commander). */
  onCommanderDrag: (fromId: PlayerId, toId: PlayerId) => void;
  /** Several players were touched at once; listed in the order they were touched. */
  onGroup: (playerIds: PlayerId[]) => void;
}

interface Press {
  playerId: PlayerId;
  x: number;
  y: number;
  dragging: boolean;
  /** Ends the press's lease on its pointer (without reporting an end). */
  dispose: () => void;
}

/** The player whose section is under a screen point (sections carry data-player-id). */
function playerAt(x: number, y: number): PlayerId | null {
  const id = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-player-id]')?.dataset.playerId;
  return PLAYER_IDS.find((p) => p === id) ?? null;
}

/**
 * Touch gestures on the players' life totals:
 * - tap: expand the player;
 * - drag to another player (or end the drag in your own section): commander damage;
 * - touch two or more players at once, then lift: act on all of them.
 */
export function usePlayerGestures(callbacks: GestureCallbacks) {
  const [drag, setDrag] = useState<DragState | null>(null);
  /** Players held down in a multi-touch gesture, in the order they were touched. */
  const [group, setGroup] = useState<PlayerId[]>([]);
  const presses = useRef(new Map<number, Press>());
  const groupRef = useRef<PlayerId[]>([]);
  const latest = useRef(callbacks);
  useEffect(() => {
    latest.current = callbacks;
  });

  const setGroupIds = (ids: PlayerId[]) => {
    groupRef.current = ids;
    setGroup(ids);
  };

  // Presses are leased from the pointer (see leasePointer), so every one ends
  // here exactly once, whether the finger lifted or the press was lost.
  const finish = (pointerId: number, end: LeaseEnd) => {
    const p = presses.current.get(pointerId);
    if (!p) return;
    presses.current.delete(pointerId);
    const lifted = end.kind === 'released';
    if (groupRef.current.length > 0) {
      // The group is complete once the last finger is up.
      if (presses.current.size === 0) {
        const ids = groupRef.current;
        setGroupIds([]);
        if (lifted) latest.current.onGroup(ids);
      }
      return;
    }
    setDrag(null);
    if (!lifted) return;
    if (!p.dragging) {
      latest.current.onTap(p.playerId);
      return;
    }
    const target = playerAt(end.event.clientX, end.event.clientY);
    if (target) latest.current.onCommanderDrag(p.playerId, target);
  };

  // Whatever is still pressed when this goes away is released with it.
  useEffect(() => {
    const held = presses.current;
    return () => {
      held.forEach((p) => p.dispose());
      held.clear();
    };
  }, []);

  const bind = (playerId: PlayerId) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      // A second finger on the same player adds nothing.
      if ([...presses.current.values()].some((p) => p.playerId === playerId)) return;
      const pointerId = e.pointerId;
      const press: Press = {
        playerId,
        x: e.clientX,
        y: e.clientY,
        dragging: false,
        dispose: () => {},
      };
      presses.current.set(pointerId, press);
      press.dispose = leasePointer(e.currentTarget, pointerId, (end) => finish(pointerId, end));
      if (!presses.current.has(pointerId)) return; // the lease ended straight away
      const touched = new Set([...presses.current.values()].map((p) => p.playerId));
      if (touched.size >= 2 || groupRef.current.length > 0) {
        // Once a second player is touched this is a group gesture, not a drag.
        setDrag(null);
        setGroupIds([...new Set([...groupRef.current, ...touched])]);
      }
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = presses.current.get(e.pointerId);
      if (!p || groupRef.current.length > 0) return;
      if (!p.dragging && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_THRESHOLD) return;
      p.dragging = true;
      setDrag({
        fromId: p.playerId,
        start: { x: p.x, y: p.y },
        current: { x: e.clientX, y: e.clientY },
        targetId: playerAt(e.clientX, e.clientY),
      });
    },
  });

  return { drag, group, bind };
}
