import { describe, expect, it } from 'vitest';
import { gridTemplate, LAYOUTS } from './layouts';

describe('layouts', () => {
  it.each(Object.values(LAYOUTS))('$id has one seat per player, all inside the grid', (layout) => {
    expect(layout.seats).toHaveLength(layout.playerCount);
    for (const s of layout.seats) {
      expect(s.row + (s.rowSpan ?? 1) - 1).toBeLessThanOrEqual(layout.rows);
      expect(s.col + (s.colSpan ?? 1) - 1).toBeLessThanOrEqual(layout.cols);
    }
  });

  it('uses equal tracks when nobody is expanded', () => {
    expect(gridTemplate(LAYOUTS['4-sides'], null)).toEqual({ rows: '1fr 1fr', cols: '1fr 1fr' });
  });

  it('enlarges the row and column of the expanded seat', () => {
    expect(gridTemplate(LAYOUTS['4-sides'], 2)).toEqual({ rows: '1fr 4fr', cols: '1fr 4fr' });
  });

  it('does not enlarge a dimension the seat spans completely', () => {
    expect(gridTemplate(LAYOUTS['4-around'], 0)).toEqual({ rows: '4fr 1fr 1fr', cols: '1fr 1fr' });
  });
});
