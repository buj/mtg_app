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

export function createGame(settings: GameSettings, timestamp: number): GameState {
  const players = PLAYER_IDS.slice(0, LAYOUTS[settings.layout].playerCount).map(
    (id): Player => ({ id, life: settings.startingLife, counters: emptyCounters(), commanderDamage: {} }),
  );
  return { settings, players, history: [], startedAt: timestamp };
}

function sameStream(a: LogEntry, b: LogEntry): boolean {
  // Quick repeats of a one-tap effect (e.g. Impact Tremors) on the same players merge.
  if (a.kind === 'effect' && b.kind === 'effect') {
    return (
      !!a.mergeable &&
      !!b.mergeable &&
      a.effect === b.effect &&
      a.playerIds.join() === b.playerIds.join() &&
      b.timestamp - a.timestamp <= COALESCE_MS
    );
  }
  // Other group effects and typed-in totals are deliberate one-off steps: never merged.
  const deliberate = (e: LogEntry) => e.kind === 'effect' || e.kind === 'setLife';
  if (deliberate(a) || deliberate(b)) return false;
  if (a.kind !== b.kind || a.playerId !== b.playerId || b.timestamp - a.timestamp > COALESCE_MS) return false;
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
      return createGame(action.settings, action.timestamp);

    case 'changeLife': {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player || action.delta === 0) return state;
      const endTotal = player.life + action.delta;
      const players = updatePlayer(state.players, player.id, (p) => ({ ...p, life: endTotal }));
      return commit(state, players, { kind: 'life', timestamp: action.timestamp, playerId: player.id, delta: action.delta, endTotal });
    }

    case 'setLife': {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player || !Number.isSafeInteger(action.life) || action.life === player.life) return state;
      const players = updatePlayer(state.players, player.id, (p) => ({ ...p, life: action.life }));
      return commit(state, players, {
        kind: 'setLife',
        timestamp: action.timestamp,
        playerId: player.id,
        delta: action.life - player.life,
        endTotal: action.life,
      });
    }

    case 'changeCounter': {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;
      const endTotal = Math.max(0, player.counters[action.counter] + action.delta);
      const delta = endTotal - player.counters[action.counter];
      if (delta === 0) return state;
      const players = updatePlayer(state.players, player.id, (p) => ({
        ...p,
        counters: { ...p.counters, [action.counter]: endTotal },
      }));
      return commit(state, players, {
        kind: 'counter',
        timestamp: action.timestamp,
        playerId: player.id,
        counter: action.counter,
        delta,
        endTotal,
      });
    }

    case 'commanderDamage': {
      const target = state.players.find((p) => p.id === action.targetId);
      if (!target) return state;
      if (!state.players.some((p) => p.id === action.sourceId)) return state;
      const current = target.commanderDamage[action.sourceId] ?? 0;
      const endTotal = Math.max(0, current + action.delta);
      const delta = endTotal - current;
      if (delta === 0) return state;
      const players = updatePlayer(state.players, target.id, (p) => ({
        ...p,
        life: p.life - delta,
        commanderDamage: { ...p.commanderDamage, [action.sourceId]: endTotal },
      }));
      return commit(state, players, {
        kind: 'commander',
        timestamp: action.timestamp,
        playerId: target.id,
        sourceId: action.sourceId,
        delta,
        endTotal,
      });
    }

    case 'applyEffect': {
      const affected = state.players.filter((p) => action.playerIds.includes(p.id));
      if (affected.length === 0 || action.delta === 0) return state;
      const { effect, delta } = action;
      const players = state.players.map((p): Player => {
        if (!affected.includes(p)) return p;
        if (effect === 'life') return { ...p, life: p.life + delta };
        const count = Math.max(0, p.counters[effect] + delta);
        return count === p.counters[effect] ? p : { ...p, counters: { ...p.counters, [effect]: count } };
      });
      if (players.every((p, i) => p === state.players[i])) return state;
      return commit(state, players, {
        kind: 'effect',
        timestamp: action.timestamp,
        playerIds: affected.map((p) => p.id),
        effect,
        delta,
        mergeable: action.mergeable,
      });
    }

    case 'undo': {
      const last = state.history.at(-1);
      if (!last) return state;
      return { ...state, players: last.before, history: state.history.slice(0, -1) };
    }
  }
}
