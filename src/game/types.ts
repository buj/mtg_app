export type PlayerId = string;

export type CounterId = 'poison' | 'energy' | 'experience' | 'rad' | 'tax';

export interface Player {
  id: PlayerId;
  name: string;
  color: string;
  life: number;
  counters: Record<CounterId, number>;
  /** Commander damage received, keyed by the id of the player who dealt it. */
  commanderDamage: Record<PlayerId, number>;
}

export interface GameSettings {
  playerCount: number;
  layoutId: string;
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
  | { kind: 'drain'; at: number; playerId: PlayerId; delta: number };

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
  | { type: 'drainOpponents'; playerId: PlayerId; amount: number; at: number }
  | { type: 'rename'; playerId: PlayerId; name: string }
  | { type: 'undo' };
