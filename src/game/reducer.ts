import { COMMANDER_DAMAGE_LETHAL, COUNTERS } from './counters';
import { getLayout } from './layouts';
import type { CounterId, GameAction, GameSettings, GameState, LogEntry, Player } from './types';

export const PLAYER_COLORS = ['#2f6fdf', '#d9423b', '#2e9d58', '#9150d6'];

/** Changes of the same kind within this window merge into one log entry / undo step. */
export const COALESCE_MS = 3000;

/** Upper bound on stored undo steps, to keep saved state small. */
export const MAX_HISTORY = 300;

export const DEFAULT_SETTINGS: GameSettings = {
  playerCount: 4,
  layoutId: '4-sides',
  startingLife: 40,
};

function emptyCounters(): Record<CounterId, number> {
  return Object.fromEntries(COUNTERS.map((c) => [c.id, 0])) as Record<CounterId, number>;
}

export function createGame(settings: GameSettings, at: number, previous: Player[] = []): GameState {
  const layout = getLayout(settings.layoutId, settings.playerCount);
  const players = Array.from({ length: settings.playerCount }, (_, i): Player => ({
    id: `p${i + 1}`,
    name: previous[i]?.name ?? `Player ${i + 1}`,
    color: PLAYER_COLORS[i],
    life: settings.startingLife,
    counters: emptyCounters(),
    commanderDamage: {},
  }));
  return { settings: { ...settings, layoutId: layout.id }, players, history: [], startedAt: at };
}

export function isEliminated(player: Player): boolean {
  if (player.life <= 0) return true;
  if (COUNTERS.some((c) => c.lethal !== undefined && player.counters[c.id] >= c.lethal)) return true;
  return Object.values(player.commanderDamage).some((d) => d >= COMMANDER_DAMAGE_LETHAL);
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

function updatePlayer(players: Player[], id: string, update: (p: Player) => Player): Player[] {
  return players.map((p) => (p.id === id ? update(p) : p));
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'newGame':
      return createGame(action.settings, action.at, state.players);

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

    case 'drainOpponents': {
      if (action.amount === 0 || !state.players.some((p) => p.id === action.playerId)) return state;
      const players = state.players.map((p) =>
        p.id === action.playerId || isEliminated(p) ? p : { ...p, life: p.life - action.amount },
      );
      return commit(state, players, { kind: 'drain', at: action.at, playerId: action.playerId, delta: -action.amount });
    }

    case 'rename': {
      const name = action.name.trim();
      if (!name) return state;
      return { ...state, players: updatePlayer(state.players, action.playerId, (p) => ({ ...p, name })) };
    }

    case 'undo': {
      const last = state.history.at(-1);
      if (!last) return state;
      // Keep names as they are now: renaming isn't an undoable step.
      const players = last.before.map((p) => ({ ...p, name: state.players.find((c) => c.id === p.id)?.name ?? p.name }));
      return { ...state, players, history: state.history.slice(0, -1) };
    }
  }
}
