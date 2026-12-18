import { describe, expect, it } from 'vitest';
import { COUNTERS } from './counters';
import { EFFECT_CHOICE_BY_ID, EFFECT_CHOICES, effectLabel } from './effects';

describe('effect choices', () => {
  it('offers damage first, then life and only the counters that make sense against other players', () => {
    expect(EFFECT_CHOICES.map((e) => e.id)).toEqual(['damage', 'life', 'poison', 'rad']);
    expect(COUNTERS.filter((c) => c.adversarial).map((c) => c.id)).toEqual(['poison', 'rad']);
  });

  it('treats damage as a plain amount that is life loss, and never negative', () => {
    const damage = EFFECT_CHOICE_BY_ID.damage;
    expect(damage.minAmount).toBe(0);
    expect(damage.signed).toBe(false);
    expect(damage.change(3)).toEqual({ effect: 'life', delta: -3 });
  });

  it('keeps life and counters signed', () => {
    expect(EFFECT_CHOICE_BY_ID.life.change(-2)).toEqual({ effect: 'life', delta: -2 });
    expect(EFFECT_CHOICE_BY_ID.life.change(5)).toEqual({ effect: 'life', delta: 5 });
    expect(EFFECT_CHOICE_BY_ID.poison.change(2)).toEqual({ effect: 'poison', delta: 2 });
  });

  it('names what an effect changes', () => {
    expect(effectLabel('life')).toBe('Life');
    expect(effectLabel('poison')).toBe('Poison');
  });
});
