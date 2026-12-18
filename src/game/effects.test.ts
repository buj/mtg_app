import { describe, expect, it } from 'vitest';
import { COUNTERS } from './counters';
import { EFFECTS } from './effects';

describe('effects', () => {
  it('offers life and only the counters that make sense against other players', () => {
    expect(EFFECTS.map((e) => e.id)).toEqual(['life', 'poison', 'rad']);
    expect(COUNTERS.filter((c) => c.adversarial).map((c) => c.id)).toEqual(['poison', 'rad']);
  });
});
