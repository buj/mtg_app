import { useRef, useState, type PointerEvent } from 'react';
import { PLAYER_IDS, type PlayerId } from '../game/players';

/** Movement (px) before a press counts as a drag rather than a tap. */
const DRAG_THRESHOLD = 12;

export interface DragState {
  fromId: PlayerId;
  start: { x: number; y: number };
  current: { x: number; y: number };
  targetId: PlayerId | null;
}

/** The player whose section is under a screen point (sections carry data-player-id). */
function playerAt(x: number, y: number): PlayerId | null {
  const id = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-player-id]')?.dataset.playerId;
  return PLAYER_IDS.find((p) => p === id) ?? null;
}

/**
 * Drag from one player's section to another's to start commander damage.
 * A press that doesn't move far is reported as a tap instead.
 */
export function useCommanderDrag(onDrop: (fromId: PlayerId, toId: PlayerId) => void) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const press = useRef<{ pointerId: number; fromId: PlayerId; x: number; y: number; dragging: boolean } | null>(
    null,
  );

  const bind = (playerId: PlayerId, onTap: () => void) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || press.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      press.current = { pointerId: e.pointerId, fromId: playerId, x: e.clientX, y: e.clientY, dragging: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || p.pointerId !== e.pointerId) return;
      if (!p.dragging && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_THRESHOLD) return;
      p.dragging = true;
      const target = playerAt(e.clientX, e.clientY);
      setDrag({
        fromId: p.fromId,
        start: { x: p.x, y: p.y },
        current: { x: e.clientX, y: e.clientY },
        targetId: target === p.fromId ? null : target,
      });
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || p.pointerId !== e.pointerId) return;
      press.current = null;
      setDrag(null);
      if (!p.dragging) {
        onTap();
        return;
      }
      const target = playerAt(e.clientX, e.clientY);
      if (target && target !== p.fromId) onDrop(p.fromId, target);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      if (press.current?.pointerId !== e.pointerId) return;
      press.current = null;
      setDrag(null);
    },
  });

  return { drag, bind };
}
