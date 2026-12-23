export type Rotation = 0 | 90 | 180 | 270;

/** A player's place on the screen; rotation turns the section to face them. */
export interface Seat {
  row: number;
  col: number;
  rowSpan?: number;
  colSpan?: number;
  rotation: Rotation;
}

/**
 * Layouts assume a portrait phone lying on the table. Seats are listed
 * clockwise around the table, so player order matches turn order.
 * Rotation 0 faces the bottom edge, 90 the left edge, 180 the top edge and
 * 270 the right edge.
 */
interface LayoutDef {
  label: string;
  playerCount: 2 | 3 | 4 | 5;
  rows: number;
  cols: number;
  seats: Seat[];
  /** Direction of the buttons in the middle of the screen, relative to the phone. */
  controls?: 'horizontal' | 'vertical';
}

const LAYOUT_DEFS = {
  '2-face': {
    label: 'Face to face',
    playerCount: 2,
    rows: 2,
    cols: 1,
    seats: [
      { row: 1, col: 1, rotation: 180 },
      { row: 2, col: 1, rotation: 0 },
    ],
  },
  '2-sides': {
    label: 'Long sides',
    playerCount: 2,
    rows: 1,
    cols: 2,
    seats: [
      { row: 1, col: 1, rotation: 90 },
      { row: 1, col: 2, rotation: 270 },
    ],
  },
  '3-sides-end': {
    label: 'Two sides + bottom',
    playerCount: 3,
    rows: 2,
    cols: 2,
    seats: [
      { row: 1, col: 1, rotation: 90 },
      { row: 1, col: 2, rotation: 270 },
      { row: 2, col: 1, colSpan: 2, rotation: 0 },
    ],
  },
  '3-end-sides': {
    label: 'Top + two sides',
    playerCount: 3,
    rows: 2,
    cols: 2,
    seats: [
      { row: 1, col: 1, colSpan: 2, rotation: 180 },
      { row: 2, col: 2, rotation: 270 },
      { row: 2, col: 1, rotation: 90 },
    ],
  },
  '4-sides': {
    label: 'Two per side',
    playerCount: 4,
    rows: 2,
    cols: 2,
    seats: [
      { row: 1, col: 1, rotation: 90 },
      { row: 1, col: 2, rotation: 270 },
      { row: 2, col: 2, rotation: 270 },
      { row: 2, col: 1, rotation: 90 },
    ],
  },
  '4-around': {
    label: 'One per edge',
    playerCount: 4,
    rows: 3,
    cols: 2,
    seats: [
      { row: 1, col: 1, colSpan: 2, rotation: 180 },
      { row: 2, col: 2, rotation: 270 },
      { row: 3, col: 1, colSpan: 2, rotation: 0 },
      { row: 2, col: 1, rotation: 90 },
    ],
  },
  '5-top-single': {
    label: 'One top, two per side',
    playerCount: 5,
    rows: 3,
    cols: 2,
    controls: 'vertical',
    seats: [
      { row: 1, col: 1, colSpan: 2, rotation: 180 },
      { row: 2, col: 2, rotation: 270 },
      { row: 3, col: 2, rotation: 270 },
      { row: 3, col: 1, rotation: 90 },
      { row: 2, col: 1, rotation: 90 },
    ],
  },
  '5-bottom-single': {
    label: 'Two per side, one bottom',
    playerCount: 5,
    rows: 3,
    cols: 2,
    controls: 'vertical',
    seats: [
      { row: 1, col: 1, rotation: 90 },
      { row: 1, col: 2, rotation: 270 },
      { row: 2, col: 2, rotation: 270 },
      { row: 3, col: 1, colSpan: 2, rotation: 0 },
      { row: 2, col: 1, rotation: 90 },
    ],
  },
} satisfies Record<string, LayoutDef>;

/** The supported layouts; the layout also determines the number of players. */
export type LayoutId = keyof typeof LAYOUT_DEFS;

export interface Layout extends LayoutDef {
  id: LayoutId;
}

export const LAYOUTS: Record<LayoutId, Layout> = Object.fromEntries(
  Object.entries(LAYOUT_DEFS).map(([id, def]) => [id, { id, ...def }]),
) as Record<LayoutId, Layout>;

export const PLAYER_COUNTS = [...new Set(Object.values(LAYOUTS).map((l) => l.playerCount))].sort();

export function layoutsFor(playerCount: number): Layout[] {
  return Object.values(LAYOUTS).filter((l) => l.playerCount === playerCount);
}

export function isLayoutId(id: unknown): id is LayoutId {
  return typeof id === 'string' && Object.hasOwn(LAYOUTS, id);
}

/** How many times larger the expanded player's rows/columns are than the rest. */
export const EXPAND_WEIGHT = 4;

function tracks(count: number, start: number, span: number, expanded: boolean): string {
  const grow = expanded && span < count;
  return Array.from({ length: count }, (_, i) => {
    const inside = i + 1 >= start && i + 1 < start + span;
    return grow && inside ? `${EXPAND_WEIGHT}fr` : '1fr';
  }).join(' ');
}

/** Grid track sizes, enlarging the tracks of the expanded seat (if any). */
export function gridTemplate(layout: Layout, expandedSeat: number | null) {
  const seat = expandedSeat === null ? undefined : layout.seats[expandedSeat];
  return {
    rows: tracks(layout.rows, seat?.row ?? 0, seat?.rowSpan ?? 1, seat !== undefined),
    cols: tracks(layout.cols, seat?.col ?? 0, seat?.colSpan ?? 1, seat !== undefined),
  };
}

export function isSideways(rotation: Rotation): boolean {
  return rotation === 90 || rotation === 270;
}
