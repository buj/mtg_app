import type { LayoutId } from './layouts';
import type { PlayerId } from './players';

export type { PlayerId };

export type CounterId = 'poison' | 'energy' | 'experience' | 'rad' | 'tax';

export interface Player {
  id: PlayerId;
  life: number;
  counters: Record<CounterId, number>;
  /** Commander damage received, keyed by the player who dealt it. */
  commanderDamage: Partial<Record<PlayerId, number>>;
}

export interface GameSettings {
  /** The seating layout, which also fixes the number of players. */
  layout: LayoutId;
  startingLife: number;
}

export type LogEntry =
  | { kind: 'life'; at: number; playerId: PlayerId; delta: number; value: number }
  | { kind: 'counter'; at: number; playerId: PlayerId; counter: CounterId; delta: number; value: number }
  | {
      kind: 'commander';
      at: number;
      /** The player receiving the damage. */
      playerId: PlayerId;
      sourceId: PlayerId;
      delta: number;
      /** Total commander damage received from this source afterwards. */
      value: number;
    }
  /** Every opponent of `playerId` lost life (named after the card Impact Tremors). */
  | { kind: 'impactTremors'; at: number; playerId: PlayerId; delta: number };

/** One undoable step: the players as they were before the step, plus its log entry. */
export interface HistoryItem {
  before: Player[];
  entry: LogEntry;
}

export interface GameState {
  settings: GameSettings;
  players: Player[];
  history: HistoryItem[];
  startedAt: number;
}

export type GameAction =
  | { type: 'newGame'; settings: GameSettings; at: number }
  | { type: 'changeLife'; playerId: PlayerId; delta: number; at: number }
  | { type: 'changeCounter'; playerId: PlayerId; counter: CounterId; delta: number; at: number }
  | { type: 'commanderDamage'; sourceId: PlayerId; targetId: PlayerId; delta: number; at: number }
  /** Each opponent of `playerId` loses `amount` life; `playerId` is unaffected. */
  | { type: 'impactTremors'; playerId: PlayerId; amount: number; at: number }
  | { type: 'undo' };
