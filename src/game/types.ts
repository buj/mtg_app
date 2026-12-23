import type { LayoutId } from './layouts';
import type { PlayerId } from './players';

export type { PlayerId };

export type CounterId = 'poison' | 'energy' | 'experience' | 'rad' | 'tax';

/** What a group effect changes: life, or one of the counters. */
export type EffectId = 'life' | CounterId;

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

/**
 * A record of one change, for the history view and for merging quick repeats.
 * `timestamp` is when the change happened (ms since the epoch); `endTotal` is
 * the total the changed value ended on (e.g. the player's life after the change).
 */
export type LogEntry =
  | { kind: 'life'; timestamp: number; playerId: PlayerId; delta: number; endTotal: number }
  | { kind: 'counter'; timestamp: number; playerId: PlayerId; counter: CounterId; delta: number; endTotal: number }
  | {
      kind: 'commander';
      timestamp: number;
      /** The player receiving the damage. */
      playerId: PlayerId;
      /** The player whose commander dealt it; can be the same player. */
      sourceId: PlayerId;
      delta: number;
      /** Total commander damage received from this source after the change. */
      endTotal: number;
    }
  /** A life total typed in directly; `delta` is how far it moved. */
  | { kind: 'setLife'; timestamp: number; playerId: PlayerId; delta: number; endTotal: number }
  /** The same change applied to several players at once. */
  | { kind: 'effect'; timestamp: number; playerIds: PlayerId[]; effect: EffectId; delta: number; /** Quick taps of the same effect on the same players merge into one step. */ mergeable?: boolean };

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
  | { type: 'newGame'; settings: GameSettings; timestamp: number }
  | { type: 'changeLife'; playerId: PlayerId; delta: number; timestamp: number }
  /** Set a player's life total to exactly `life`. */
  | { type: 'setLife'; playerId: PlayerId; life: number; timestamp: number }
  | { type: 'changeCounter'; playerId: PlayerId; counter: CounterId; delta: number; timestamp: number }
  | { type: 'commanderDamage'; sourceId: PlayerId; targetId: PlayerId; delta: number; timestamp: number }
  /** Change life or a counter by `delta` for every listed player, as one undoable step. */
  | { type: 'applyEffect'; playerIds: PlayerId[]; effect: EffectId; delta: number; timestamp: number; mergeable?: boolean }
  | { type: 'undo' };
