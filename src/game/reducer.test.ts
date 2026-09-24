import { describe, expect, it } from 'vitest';
import { COALESCE_MS, createGame, gameReducer, isEliminated } from './reducer';
import type { GameAction, GameState } from './types';

const start = () => createGame({ playerCount: 4, layoutId: '4-sides', startingLife: 40 }, 0);
const run = (state: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, state);
const life = (s: GameState) => s.players.map((p) => p.life);

describe('createGame', () => {
  it('creates players with starting life', () => {
    const s = start();
    expect(life(s)).toEqual([40, 40, 40, 40]);
    expect(s.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
  });

  it('keeps names from the previous game', () => {
    let s = run(start(), { type: 'rename', playerId: 'p2', name: 'Alice' });
    s = run(s, { type: 'newGame', settings: { playerCount: 3, layoutId: '3-sides-end', startingLife: 30 }, at: 5 });
    expect(s.players.map((p) => p.name)).toEqual(['Player 1', 'Alice', 'Player 3']);
    expect(life(s)).toEqual([30, 30, 30]);
  });

  it('falls back to a valid layout for the player count', () => {
    const s = createGame({ playerCount: 2, layoutId: '4-sides', startingLife: 20 }, 0);
    expect(s.settings.layoutId).toBe('2-face');
  });
});

describe('life', () => {
  it('changes life and allows going below zero', () => {
    const s = run(start(), { type: 'changeLife', playerId: 'p1', delta: -45, at: 0 });
    expect(s.players[0].life).toBe(-5);
    expect(isEliminated(s.players[0])).toBe(true);
  });

  it('merges quick taps into one history step', () => {
    const s = run(
      start(),
      { type: 'changeLife', playerId: 'p1', delta: -1, at: 0 },
      { type: 'changeLife', playerId: 'p1', delta: -1, at: 500 },
      { type: 'changeLife', playerId: 'p1', delta: -1, at: 1000 },
    );
    expect(s.history).toHaveLength(1);
    expect(s.history[0].entry).toMatchObject({ kind: 'life', delta: -3, value: 37 });
  });

  it('starts a new step after a pause or for another player', () => {
    const s = run(
      start(),
      { type: 'changeLife', playerId: 'p1', delta: -1, at: 0 },
      { type: 'changeLife', playerId: 'p1', delta: -1, at: COALESCE_MS + 1 },
      { type: 'changeLife', playerId: 'p2', delta: -1, at: COALESCE_MS + 2 },
    );
    expect(s.history).toHaveLength(3);
  });
});

describe('counters', () => {
  it('never goes below zero', () => {
    const s = run(start(), { type: 'changeCounter', playerId: 'p1', counter: 'energy', delta: -1, at: 0 });
    expect(s.players[0].counters.energy).toBe(0);
    expect(s.history).toHaveLength(0);
  });

  it('eliminates at 10 poison', () => {
    const s = run(start(), { type: 'changeCounter', playerId: 'p1', counter: 'poison', delta: 10, at: 0 });
    expect(isEliminated(s.players[0])).toBe(true);
  });
});

describe('commander damage', () => {
  it('tracks damage per source and reduces life', () => {
    const s = run(
      start(),
      { type: 'commanderDamage', sourceId: 'p1', targetId: 'p2', delta: 5, at: 0 },
      { type: 'commanderDamage', sourceId: 'p3', targetId: 'p2', delta: 2, at: 10 },
    );
    expect(s.players[1].commanderDamage).toEqual({ p1: 5, p3: 2 });
    expect(s.players[1].life).toBe(33);
  });

  it('restores life when damage is corrected down, but not below zero damage', () => {
    const s = run(
      start(),
      { type: 'commanderDamage', sourceId: 'p1', targetId: 'p2', delta: 3, at: 0 },
      { type: 'commanderDamage', sourceId: 'p1', targetId: 'p2', delta: -5, at: 10 },
    );
    expect(s.players[1].commanderDamage.p1).toBe(0);
    expect(s.players[1].life).toBe(40);
  });

  it('eliminates at 21 from one commander', () => {
    const s = run(start(), { type: 'commanderDamage', sourceId: 'p1', targetId: 'p2', delta: 21, at: 0 });
    expect(isEliminated(s.players[1])).toBe(true);
  });

  it('ignores damage to yourself', () => {
    const s = run(start(), { type: 'commanderDamage', sourceId: 'p1', targetId: 'p1', delta: 3, at: 0 });
    expect(s).toEqual(start());
  });
});

describe('drainOpponents', () => {
  it('reduces every living opponent', () => {
    let s = run(start(), { type: 'changeLife', playerId: 'p4', delta: -40, at: 0 });
    s = run(s, { type: 'drainOpponents', playerId: 'p1', amount: 1, at: 10_000 });
    expect(life(s)).toEqual([40, 39, 39, 0]);
  });
});

describe('undo', () => {
  it('reverts the last step, keeping current names', () => {
    let s = run(
      start(),
      { type: 'changeLife', playerId: 'p1', delta: -2, at: 0 },
      { type: 'commanderDamage', sourceId: 'p2', targetId: 'p1', delta: 4, at: 10 },
      { type: 'rename', playerId: 'p1', name: 'Bob' },
    );
    s = run(s, { type: 'undo' });
    expect(s.players[0]).toMatchObject({ life: 38, commanderDamage: {}, name: 'Bob' });
    s = run(s, { type: 'undo' }, { type: 'undo' });
    expect(life(s)).toEqual([40, 40, 40, 40]);
    expect(s.history).toHaveLength(0);
  });
});
