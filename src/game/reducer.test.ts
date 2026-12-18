import { describe, expect, it } from 'vitest';
import { COALESCE_MS, createGame, gameReducer } from './reducer';
import type { GameAction, GameSettings, GameState } from './types';

const start = () => createGame({ layout: '4-sides', startingLife: 40 }, 0);
const run = (state: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, state);
const life = (s: GameState) => s.players.map((p) => p.life);

describe('createGame', () => {
  it('creates one player per seat of the layout, with starting life', () => {
    expect(start().players.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(life(start())).toEqual([40, 40, 40, 40]);
    const s = createGame({ layout: '3-end-sides', startingLife: 30 }, 0);
    expect(life(s)).toEqual([30, 30, 30]);
  });

  it('only accepts supported layouts', () => {
    // @ts-expect-error: layouts are a closed set, checked by the compiler.
    const unsupported: GameSettings = { layout: '5-ring', startingLife: 40 };
    expect(unsupported).toBeDefined();
  });

  it('starts over on a new game', () => {
    let s = run(start(), { type: 'changeLife', playerId: 'p1', delta: -5, timestamp: 0 });
    s = run(s, { type: 'newGame', settings: { layout: '2-face', startingLife: 20 }, timestamp: 5 });
    expect(life(s)).toEqual([20, 20]);
    expect(s.history).toHaveLength(0);
  });
});

describe('life', () => {
  it('changes life and allows going below zero', () => {
    const s = run(start(), { type: 'changeLife', playerId: 'p1', delta: -45, timestamp: 0 });
    expect(s.players[0].life).toBe(-5);
  });

  it('merges quick taps into one history step', () => {
    const s = run(
      start(),
      { type: 'changeLife', playerId: 'p1', delta: -1, timestamp: 0 },
      { type: 'changeLife', playerId: 'p1', delta: -1, timestamp: 500 },
      { type: 'changeLife', playerId: 'p1', delta: -1, timestamp: 1000 },
    );
    expect(s.history).toHaveLength(1);
    expect(s.history[0].entry).toMatchObject({ kind: 'life', delta: -3, endTotal: 37 });
  });

  it('starts a new step after a pause or for another player', () => {
    const s = run(
      start(),
      { type: 'changeLife', playerId: 'p1', delta: -1, timestamp: 0 },
      { type: 'changeLife', playerId: 'p1', delta: -1, timestamp: COALESCE_MS + 1 },
      { type: 'changeLife', playerId: 'p2', delta: -1, timestamp: COALESCE_MS + 2 },
    );
    expect(s.history).toHaveLength(3);
  });
});

describe('counters', () => {
  it('never goes below zero', () => {
    const s = run(start(), { type: 'changeCounter', playerId: 'p1', counter: 'energy', delta: -1, timestamp: 0 });
    expect(s.players[0].counters.energy).toBe(0);
    expect(s.history).toHaveLength(0);
  });
});

describe('commander damage', () => {
  it('tracks damage per source and reduces life', () => {
    const s = run(
      start(),
      { type: 'commanderDamage', sourceId: 'p1', targetId: 'p2', delta: 5, timestamp: 0 },
      { type: 'commanderDamage', sourceId: 'p3', targetId: 'p2', delta: 2, timestamp: 10 },
    );
    expect(s.players[1].commanderDamage).toEqual({ p1: 5, p3: 2 });
    expect(s.players[1].life).toBe(33);
  });

  it('restores life when damage is corrected down, but not below zero damage', () => {
    const s = run(
      start(),
      { type: 'commanderDamage', sourceId: 'p1', targetId: 'p2', delta: 3, timestamp: 0 },
      { type: 'commanderDamage', sourceId: 'p1', targetId: 'p2', delta: -5, timestamp: 10 },
    );
    expect(s.players[1].commanderDamage.p1).toBe(0);
    expect(s.players[1].life).toBe(40);
  });

  it('counts damage from a player\'s own commander', () => {
    const s = run(start(), { type: 'commanderDamage', sourceId: 'p1', targetId: 'p1', delta: 3, timestamp: 0 });
    expect(s.players[0].commanderDamage).toEqual({ p1: 3 });
    expect(s.players[0].life).toBe(37);
  });
});

describe('impactTremors', () => {
  it('reduces every opponent, including ones at 0 or below, but not the player', () => {
    let s = run(start(), { type: 'changeLife', playerId: 'p4', delta: -40, timestamp: 0 });
    s = run(s, { type: 'impactTremors', playerId: 'p1', amount: 1, timestamp: 10_000 });
    expect(life(s)).toEqual([40, 39, 39, -1]);
    expect(s.history.at(-1)?.entry).toMatchObject({ kind: 'impactTremors', playerId: 'p1', delta: -1 });
  });
});

describe('undo', () => {
  it('reverts one step at a time', () => {
    let s = run(
      start(),
      { type: 'changeLife', playerId: 'p1', delta: -2, timestamp: 0 },
      { type: 'commanderDamage', sourceId: 'p2', targetId: 'p1', delta: 4, timestamp: 10 },
    );
    s = run(s, { type: 'undo' });
    expect(s.players[0]).toMatchObject({ life: 38, commanderDamage: {} });
    s = run(s, { type: 'undo' }, { type: 'undo' });
    expect(life(s)).toEqual([40, 40, 40, 40]);
    expect(s.history).toHaveLength(0);
  });
});
