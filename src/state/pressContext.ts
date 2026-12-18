import { createContext, useContext } from 'react';
import type { PressRegistry } from '../hooks/pressRegistry';

export const PressContext = createContext<PressRegistry | null>(null);

export function usePressRegistry(): PressRegistry {
  const registry = useContext(PressContext);
  if (!registry) throw new Error('usePressRegistry must be used inside PressProvider');
  return registry;
}
