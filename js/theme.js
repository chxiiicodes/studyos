import * as store from './db.js';
export const PREFS = [['auto', 'Auto'], ['aube', 'Aube'], ['lumen', 'Lumen']];
const mq = matchMedia('(prefers-color-scheme: dark)');
export const resolve = (pref) => (pref === 'aube' ? 'aube' : pref === 'lumen' ? 'lumen' : mq.matches ? 'aube' : 'lumen');
export function applyTheme(pref, animate = false) {
  const t = resolve(pref); const root = document.documentElement;
  try { localStorage.setItem('studyos.theme', pref); } catch { /* optionnel */ }
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) { root.classList.add('theming'); setTimeout(() => root.classList.remove('theming'), 300); }
  root.dataset.skin = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'aube' ? '#0E1120' : '#F5F3EE');
}
export const currentPref = () => store.getSetting('theme', 'auto');
mq.addEventListener?.('change', () => { if (currentPref() === 'auto') applyTheme('auto', true); });
