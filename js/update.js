// Mises à jour automatiques : le service worker télécharge la nouvelle version en arrière-plan,
// l'app la recharge quand c'est sans risque (en arrière-plan, hors session en cours).
import * as L from './logic.js';
import { navigate } from './ui.js';
import { BUILD } from './version.js';

let reg = null, stale = false, reloading = false;

export const buildId = () => (BUILD.startsWith('__') ? 'dev' : BUILD);

function reloadNow() { if (reloading) return; reloading = true; location.reload(); }

/** Demande au navigateur de chercher une nouvelle version du service worker. */
export async function checkForUpdate() {
  try { reg = reg || (await navigator.serviceWorker?.getRegistration()); await reg?.update(); return true; } catch { return false; }
}

export function initUpdates() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'nav') navigate(d.hash);
    else if (d.type === 'activated' && d.build !== BUILD) stale = true; // une version plus récente a pris la main
  });
  window.addEventListener('load', async () => {
    try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); checkForUpdate(); } catch { /* hors ligne ou non supporté */ }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (stale && !L.current()) reloadNow(); } // rechargement invisible, jamais pendant une session
    else checkForUpdate();
  });
  setInterval(checkForUpdate, 30 * 60 * 1000);
}
