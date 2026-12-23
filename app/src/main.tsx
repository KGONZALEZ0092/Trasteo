import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { aliasLegacyVista, classicAppUrl, classicForwardUrl } from './ui/nav/legacy';
import { registerOffline } from './offline';
import './ui/styles/index.css';

// Direcciones antiguas (?vista=salto, retos, camino-N…) se traducen a su pantalla de la v3. Lo poco que quede solo
// en Trasteo clásico se abre allí.
{
  const q = new URLSearchParams(window.location.search);
  const alias = aliasLegacyVista(q.get('vista'));
  if (alias) {
    q.set('vista', alias.vista); if (alias.ritmo) q.set('ritmo', alias.ritmo);
    try { window.history.replaceState(null, '', window.location.pathname + '?' + q + window.location.hash); } catch { /* */ }
  }
}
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
