import type { DragState } from '../hooks/usePlayerGestures';
import styles from './DragLine.module.css';

/** The arrow drawn while dragging commander damage from one player to another. */
export function DragLine({ drag, color }: { drag: DragState; color: string }) {
  const { start, current } = drag;
  return (
    <svg className={styles.overlay} aria-hidden>
      <defs>
        <marker id="drag-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill={color} />
        </marker>
      </defs>
      <line
        x1={start.x}
        y1={start.y}
        x2={current.x}
        y2={current.y}
        stroke={color}
        strokeWidth={8}
        strokeLinecap="round"
        strokeDasharray="2 14"
        markerEnd="url(#drag-arrow)"
      />
      <circle cx={start.x} cy={start.y} r={14} fill={color} />
    </svg>
  );
}
