import { COUNTERS } from './counters';
import type { EffectId } from './types';

export interface EffectDef {
  id: EffectId;
  label: string;
  symbol: string;
  /** How much one tap on the amount buttons changes the amount. */
  step: number;
  /** The amount offered first: losing life, or adding a counter. */
  defaultDelta: number;
}

/** Everything a group effect can change: life first, then the counters. */
export const EFFECTS: EffectDef[] = [
  { id: 'life', label: 'Life', symbol: '♥', step: 1, defaultDelta: -1 },
  ...COUNTERS.map((c): EffectDef => ({
    id: c.id,
    label: c.label,
    symbol: c.symbol,
    step: c.step,
    defaultDelta: c.step,
  })),
];

export const EFFECT_BY_ID = Object.fromEntries(EFFECTS.map((e) => [e.id, e])) as Record<EffectId, EffectDef>;
