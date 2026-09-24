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
export interface Layout {
  id: string;
  label: string;
  playerCount: number;
  rows: number;
  cols: number;
  seats: Seat[];
}

export const LAYOUTS: Layout[] = [
  {
    id: '2-face',
    label: 'Face to face',
    playerCount: 2,
    rows: 2,
    cols: 1,
    seats: [
      { row: 1, col: 1, rotation: 180 },
      { row: 2, col: 1, rotation: 0 },
    ],
  },
  {
    id: '2-sides',
    label: 'Long sides',
    playerCount: 2,
    rows: 1,
    cols: 2,
    seats: [
      { row: 1, col: 1, rotation: 90 },
      { row: 1, col: 2, rotation: 270 },
    ],
  },
  {
    id: '3-sides-end',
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
  {
    id: '3-end-sides',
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
  {
    id: '4-sides',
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
  {
    id: '4-around',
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
];

export function layoutsFor(playerCount: number): Layout[] {
  return LAYOUTS.filter((l) => l.playerCount === playerCount);
}

export function getLayout(id: string, playerCount: number): Layout {
  return LAYOUTS.find((l) => l.id === id && l.playerCount === playerCount) ?? layoutsFor(playerCount)[0];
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
