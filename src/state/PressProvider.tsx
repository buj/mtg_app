import { useEffect, useState, type ReactNode } from 'react';
import { PressRegistry } from '../hooks/pressRegistry';
import { PressContext } from './pressContext';

/** One registry for the whole app, so every press knows about every other. */
export function PressProvider({ children }: { children: ReactNode }) {
  const [registry] = useState(() => new PressRegistry());
  useEffect(() => () => registry.dispose(), [registry]);
  return <PressContext.Provider value={registry}>{children}</PressContext.Provider>;
}
