import type { CounterId } from './types';

export interface CounterDef {
  id: CounterId;
  label: string;
  /** Short symbol shown in compact badges. */
  symbol: string;
  /** How much one tap changes the counter. */
  step: number;
  /** Does it make sense to put it on other players (as opposed to only your own)? */
  adversarial: boolean;
}

export const COUNTERS: CounterDef[] = [
  { id: 'poison', label: 'Poison', symbol: '☣', step: 1, adversarial: true },
  { id: 'tax', label: 'Cmdr tax', symbol: '⧗', step: 2, adversarial: false },
  { id: 'energy', label: 'Energy', symbol: '⚡', step: 1, adversarial: false },
  { id: 'experience', label: 'Experience', symbol: '✦', step: 1, adversarial: false },
  { id: 'rad', label: 'Rad', symbol: '☢', step: 1, adversarial: true },
];

export const COUNTER_BY_ID = Object.fromEntries(COUNTERS.map((c) => [c.id, c])) as Record<
  CounterId,
  CounterDef
>;
