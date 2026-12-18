import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { GameProvider } from './state/GameProvider.tsx';
import { PressProvider } from './state/PressProvider.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PressProvider>
      <GameProvider>
        <App />
      </GameProvider>
    </PressProvider>
  </StrictMode>,
);
