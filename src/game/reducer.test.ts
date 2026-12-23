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

describe('setLife', () => {
  it('sets an exact total, including a big or negative one', () => {
    let s = run(start(), { type: 'setLife', playerId: 'p2', life: 1234567, timestamp: 0 });
    expect(life(s)).toEqual([40, 1234567, 40, 40]);
    s = run(s, { type: 'setLife', playerId: 'p2', life: -3, timestamp: 10 });
    expect(s.players[1].life).toBe(-3);
  });

  it('is its own undo step, never merged with taps before or after it', () => {
    let s = run(
      start(),
      { type: 'changeLife', playerId: 'p1', delta: -1, timestamp: 0 },
      { type: 'setLife', playerId: 'p1', life: 100, timestamp: 100 },
      { type: 'changeLife', playerId: 'p1', delta: -1, timestamp: 200 },
    );
    expect(s.history).toHaveLength(3);
    expect(s.history[1].entry).toMatchObject({ kind: 'setLife', delta: 61, endTotal: 100 });
    s = run(s, { type: 'undo' }, { type: 'undo' });
    expect(s.players[0].life).toBe(39);
  });

  it('ignores no-ops and totals that are not whole numbers', () => {
    expect(run(start(), { type: 'setLife', playerId: 'p1', life: 40, timestamp: 0 }).history).toHaveLength(0);
    expect(run(start(), { type: 'setLife', playerId: 'p1', life: 1.5, timestamp: 0 })).toEqual(start());
    expect(run(start(), { type: 'setLife', playerId: 'p1', life: NaN, timestamp: 0 })).toEqual(start());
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

describe('applyEffect', () => {
  it('changes life for every listed player and nobody else', () => {
    const s = run(start(), { type: 'applyEffect', playerIds: ['p2', 'p3', 'p4'], effect: 'life', delta: -1, timestamp: 0 });
    expect(life(s)).toEqual([40, 39, 39, 39]);
    expect(s.history.at(-1)?.entry).toMatchObject({ kind: 'effect', playerIds: ['p2', 'p3', 'p4'], effect: 'life', delta: -1 });
  });

  it('adds counters, and never takes them below zero', () => {
    let s = run(start(), { type: 'applyEffect', playerIds: ['p1', 'p2'], effect: 'poison', delta: 2, timestamp: 0 });
    expect(s.players.map((p) => p.counters.poison)).toEqual([2, 2, 0, 0]);
    s = run(s, { type: 'applyEffect', playerIds: ['p1', 'p3'], effect: 'poison', delta: -5, timestamp: 10 });
    expect(s.players.map((p) => p.counters.poison)).toEqual([0, 2, 0, 0]);
  });

  it('ignores unknown players and no-op effects', () => {
    const none = run(start(), { type: 'applyEffect', playerIds: [], effect: 'life', delta: -1, timestamp: 0 });
    expect(none).toEqual(start());
    const zero = run(start(), { type: 'applyEffect', playerIds: ['p1'], effect: 'life', delta: 0, timestamp: 0 });
    expect(zero).toEqual(start());
    const floor = run(start(), { type: 'applyEffect', playerIds: ['p1'], effect: 'poison', delta: -1, timestamp: 0 });
    expect(floor.history).toHaveLength(0);
  });

  it('is one undo step that is never merged with the next one', () => {
    let s = run(
      start(),
      { type: 'applyEffect', playerIds: ['p2', 'p3'], effect: 'life', delta: -1, timestamp: 0 },
      { type: 'applyEffect', playerIds: ['p2', 'p3'], effect: 'life', delta: -1, timestamp: 100 },
    );
    expect(s.history).toHaveLength(2);
    s = run(s, { type: 'undo' });
    expect(life(s)).toEqual([40, 39, 39, 40]);
  });
});

describe('applyEffect with mergeable taps', () => {
  const tremor = (timestamp: number): GameAction => ({
    type: 'applyEffect',
    playerIds: ['p2', 'p3', 'p4'],
    effect: 'life',
    delta: -1,
    timestamp,
    mergeable: true,
  });

  it('merges quick repeats into one undo step', () => {
    let s = run(start(), tremor(0), tremor(500), tremor(900));
    expect(life(s)).toEqual([40, 37, 37, 37]);
    expect(s.history).toHaveLength(1);
    expect(s.history[0].entry).toMatchObject({ kind: 'effect', delta: -3 });
    s = run(s, { type: 'undo' });
    expect(life(s)).toEqual([40, 40, 40, 40]);
  });

  it('starts a new step after the window, or for different players', () => {
    let s = run(start(), tremor(0), tremor(5000));
    expect(s.history).toHaveLength(2);
    s = run(s, { type: 'applyEffect', playerIds: ['p1', 'p2'], effect: 'life', delta: -1, timestamp: 5100, mergeable: true });
    expect(s.history).toHaveLength(3);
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
