import { COUNTERS } from './counters';
import { LAYOUTS } from './layouts';
import { PLAYER_IDS } from './players';
import type { CounterId, GameAction, GameSettings, GameState, LogEntry, Player, PlayerId } from './types';

/** Changes of the same kind within this window merge into one log entry / undo step. */
export const COALESCE_MS = 3000;

/** Upper bound on stored undo steps, to keep saved state small. */
export const MAX_HISTORY = 300;

export const DEFAULT_SETTINGS: GameSettings = {
  layout: '4-sides',
  startingLife: 40,
};

function emptyCounters(): Record<CounterId, number> {
  return Object.fromEntries(COUNTERS.map((c) => [c.id, 0])) as Record<CounterId, number>;
}

export function createGame(settings: GameSettings, at: number): GameState {
  const players = PLAYER_IDS.slice(0, LAYOUTS[settings.layout].playerCount).map(
    (id): Player => ({ id, life: settings.startingLife, counters: emptyCounters(), commanderDamage: {} }),
  );
  return { settings, players, history: [], startedAt: at };
}

function sameStream(a: LogEntry, b: LogEntry): boolean {
  if (a.kind !== b.kind || a.playerId !== b.playerId || b.at - a.at > COALESCE_MS) return false;
  if (a.kind === 'counter' && b.kind === 'counter') return a.counter === b.counter;
  if (a.kind === 'commander' && b.kind === 'commander') return a.sourceId === b.sourceId;
  return true;
}

/**
 * Records an undoable change. A change continuing the most recent entry's
 * stream (e.g. tapping -1 repeatedly) is merged into it, so it stays one log
 * line and one undo step.
 */
function commit(state: GameState, players: Player[], entry: LogEntry): GameState {
  const last = state.history.at(-1);
  if (last && sameStream(last.entry, entry)) {
    const merged = { ...entry, delta: last.entry.delta + entry.delta } as LogEntry;
    return { ...state, players, history: [...state.history.slice(0, -1), { before: last.before, entry: merged }] };
  }
  const history = [...state.history, { before: state.players, entry }].slice(-MAX_HISTORY);
  return { ...state, players, history };
}

function updatePlayer(players: Player[], id: PlayerId, update: (p: Player) => Player): Player[] {
  return players.map((p) => (p.id === id ? update(p) : p));
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'newGame':
      return createGame(action.settings, action.at);

    case 'changeLife': {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player || action.delta === 0) return state;
      const value = player.life + action.delta;
      const players = updatePlayer(state.players, player.id, (p) => ({ ...p, life: value }));
      return commit(state, players, { kind: 'life', at: action.at, playerId: player.id, delta: action.delta, value });
    }

    case 'changeCounter': {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;
      const value = Math.max(0, player.counters[action.counter] + action.delta);
      const delta = value - player.counters[action.counter];
      if (delta === 0) return state;
      const players = updatePlayer(state.players, player.id, (p) => ({
        ...p,
        counters: { ...p.counters, [action.counter]: value },
      }));
      return commit(state, players, {
        kind: 'counter',
        at: action.at,
        playerId: player.id,
        counter: action.counter,
        delta,
        value,
      });
    }

    case 'commanderDamage': {
      const target = state.players.find((p) => p.id === action.targetId);
      if (!target || action.sourceId === action.targetId) return state;
      if (!state.players.some((p) => p.id === action.sourceId)) return state;
      const current = target.commanderDamage[action.sourceId] ?? 0;
      const value = Math.max(0, current + action.delta);
      const delta = value - current;
      if (delta === 0) return state;
      const players = updatePlayer(state.players, target.id, (p) => ({
        ...p,
        life: p.life - delta,
        commanderDamage: { ...p.commanderDamage, [action.sourceId]: value },
      }));
      return commit(state, players, {
        kind: 'commander',
        at: action.at,
        playerId: target.id,
        sourceId: action.sourceId,
        delta,
        value,
      });
    }

    case 'impactTremors': {
      if (action.amount === 0 || !state.players.some((p) => p.id === action.playerId)) return state;
      const players = state.players.map((p) => (p.id === action.playerId ? p : { ...p, life: p.life - action.amount }));
      return commit(state, players, {
        kind: 'impactTremors',
        at: action.at,
        playerId: action.playerId,
        delta: -action.amount,
      });
    }

    case 'undo': {
      const last = state.history.at(-1);
      if (!last) return state;
      return { ...state, players: last.before, history: state.history.slice(0, -1) };
    }
  }
}
