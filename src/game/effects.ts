import { COUNTER_BY_ID, COUNTERS } from './counters';
import type { EffectId } from './types';

/** What the group-effect window offers: damage, which is not a separate game effect but life loss. */
export type EffectChoiceId = 'damage' | EffectId;

export interface EffectChoice {
  id: EffectChoiceId;
  label: string;
  symbol: string;
  /** How much one tap on the amount buttons changes the amount. */
  step: number;
  /** The amount offered first. */
  defaultAmount: number;
  /** The smallest amount allowed: damage can never be negative. */
  minAmount?: number;
  /** Shown with its sign (+3, −3) rather than as a plain number. */
  signed: boolean;
  /** What an amount does to the game. */
  change(amount: number): { effect: EffectId; delta: number };
}

/**
 * What a group effect can be: damage (the default), a signed change of life,
 * and the counters that make sense to put on other players.
 */
export const EFFECT_CHOICES: EffectChoice[] = [
  {
    id: 'damage',
    label: 'Damage',
    symbol: '✸',
    step: 1,
    defaultAmount: 1,
    minAmount: 0,
    signed: false,
    change: (amount) => ({ effect: 'life', delta: -amount }),
  },
  {
    id: 'life',
    label: 'Life',
    symbol: '♥',
    step: 1,
    defaultAmount: -1,
    signed: true,
    change: (amount) => ({ effect: 'life', delta: amount }),
  },
  ...COUNTERS.filter((c) => c.adversarial).map(
    (c): EffectChoice => ({
      id: c.id,
      label: c.label,
      symbol: c.symbol,
      step: c.step,
      defaultAmount: c.step,
      signed: true,
      change: (amount) => ({ effect: c.id, delta: amount }),
    }),
  ),
];

export const EFFECT_CHOICE_BY_ID = Object.fromEntries(EFFECT_CHOICES.map((e) => [e.id, e])) as Record<
  EffectChoiceId,
  EffectChoice
>;

/** What an effect changes, in words, for the history. */
export function effectLabel(effect: EffectId): string {
  return effect === 'life' ? 'Life' : COUNTER_BY_ID[effect].label;
}
