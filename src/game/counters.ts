import type { CounterId } from './types';

export interface CounterDef {
  id: CounterId;
  label: string;
  /** Short symbol shown in compact badges. */
  symbol: string;
  /** How much one tap changes the counter. */
  step: number;
  /** Reaching this value eliminates the player. */
  lethal?: number;
}

export const COUNTERS: CounterDef[] = [
  { id: 'poison', label: 'Poison', symbol: '☣', step: 1, lethal: 10 },
  { id: 'tax', label: 'Cmdr tax', symbol: '⧗', step: 2 },
  { id: 'energy', label: 'Energy', symbol: '⚡', step: 1 },
  { id: 'experience', label: 'Experience', symbol: '✦', step: 1 },
  { id: 'rad', label: 'Rad', symbol: '☢', step: 1 },
];

export const COUNTER_BY_ID = Object.fromEntries(COUNTERS.map((c) => [c.id, c])) as Record<
  CounterId,
  CounterDef
>;

export const COMMANDER_DAMAGE_LETHAL = 21;
