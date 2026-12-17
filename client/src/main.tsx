import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { colors } from '@sweet/shared';
import { App } from './App';
import './styles.css';

for (const [name, value] of Object.entries(colors)) {
  document.documentElement.style.setProperty(`--${name}`, value);
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
