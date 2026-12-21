import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { classicAppUrl, classicForwardUrl } from './ui/nav/legacy';
import { registerOffline } from './offline';
import './ui/styles/index.css';

// Lo que solo hace Trasteo clásico (pantallas aún sin migrar, enlaces compartidos, vuelta del pago…) se abre allí.
const forward = classicForwardUrl(window.location.search, window.location.hash, classicAppUrl());
if (forward) {
  window.location.replace(forward);
} else {
  const root = document.getElementById('root');
  if (!root) throw new Error('Falta el elemento #root');
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  registerOffline();
}
