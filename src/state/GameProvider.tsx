import { useEffect, useReducer, type ReactNode } from 'react';
import { isLayoutId } from '../game/layouts';
import { createGame, DEFAULT_SETTINGS, gameReducer } from '../game/reducer';
import type { GameState } from '../game/types';
import { GameDispatchContext, GameStateContext } from './context';

const STORAGE_KEY = 'mtg-life/game/v3';

function load(): GameState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const game = saved && (JSON.parse(saved) as GameState);
    if (game && isLayoutId(game.settings?.layout)) return game;
  } catch {
    // Unavailable or corrupt storage: start fresh.
  }
  return createGame(DEFAULT_SETTINGS, Date.now());
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked: the game still works, it just won't survive a reload.
    }
  }, [state]);

  return (
    <GameStateContext.Provider value={state}>
      <GameDispatchContext.Provider value={dispatch}>{children}</GameDispatchContext.Provider>
    </GameStateContext.Provider>
  );
}
