import * as store from './db.js';
import * as L from './logic.js';
import { $, bind, I, runRings, closeAllSheets, navigate, haptic, toast } from './ui.js';
import { applyTheme } from './theme.js';
import { nameScreen, showWelcome } from './screens/welcome.js';
import { homeScreen } from './screens/home.js';
import { subjectsScreen, subjectScreen, chapterScreen, openSubjectSheet } from './screens/subjects.js';
import { chronoScreen, historyScreen } from './screens/session.js';
import { goalsScreen } from './screens/goals.js';
import { reviewsScreen } from './screens/reviews.js';
import { statsScreen } from './screens/stats.js';
import { homeworkScreen, assessmentScreen } from './screens/assessments.js';
import { settingsScreen } from './screens/settings.js';

const host = $('#app');
let nav = null, active = null, unsub = null, booted = false;

const ROUTES = {
  home: [() => homeScreen(), 'home'], subjects: [() => subjectsScreen(), 'subjects'], subject: [(id) => subjectScreen(id), 'subjects'],
  chapter: [(id) => chapterScreen(id), 'subjects'], homework: [() => homeworkScreen(), 'subjects'], assessment: [(id) => assessmentScreen(id), 'subjects'],
  chrono: [() => chronoScreen(), ''], history: [() => historyScreen(), ''], goals: [() => goalsScreen(), 'goals'], stats: [() => statsScreen(), 'stats'],
  reviews: [() => reviewsScreen(), ''], settings: [() => settingsScreen(), ''],
};

function buildNav() {
  nav = document.createElement('nav');
  nav.className = 'nav hide'; nav.setAttribute('aria-label', 'Navigation principale');
  nav.innerHTML = `<a href="#/home" data-t="home">${I.home}Accueil</a><a href="#/subjects" data-t="subjects">${I.book}Matières</a>
    <button class="go" data-go aria-label="Démarrer une session">${I.play}</button>
    <a href="#/goals" data-t="goals">${I.target}Objectifs</a><a href="#/stats" data-t="stats">${I.chart}Stats</a>`;
  nav.querySelector('[data-go]').addEventListener('click', startFlow);
  host.appendChild(nav);
}

function startFlow() {
  haptic(20);
  if (L.current()) return navigate('#/chrono');
  if (!L.subjects().length) { openSubjectSheet({ onSaved: () => { const s = L.startSession(); if (s) navigate('#/chrono'); } }); toast('Crée d’abord une matière, la session démarre ensuite.', { ms: 3500 }); return; }
  const s = L.startSession(); // synchrone : la session est écrite à l'instant du tap
  navigate(s ? '#/chrono' : '#/home');
}

function teardown() {
  if (!active) return;
  try { active.cleanup?.(); } catch (e) { console.error(e); }
  active.unbind?.(); unsub?.(); active.el.remove(); active = null; unsub = null;
}

function mount(def, tab, { first = true } = {}) {
  teardown();
  const el = document.createElement('div');
  el.className = 'screen enter ' + (def.cls || '');
  const draw = (f) => {
    const sc = el.scrollTop;
    try { el.innerHTML = def.render(f); } catch (e) { console.error(e); el.innerHTML = `<div class="err-banner">Une erreur est survenue sur cet écran. <a class="link" href="#/home">Retour à l’accueil</a></div>`; }
    runRings(el, f); if (!f) { el.classList.add('noanim'); el.scrollTop = sc; }
  };
  draw(true);
  host.insertBefore(el, nav);
  const unbind = bind(el, def.actions || {});
  const rerender = () => { if (def.noRerender) return; const ae = document.activeElement; if (ae && el.contains(ae) && /INPUT|TEXTAREA/.test(ae.tagName) && ae.id !== 'q') return; draw(false); };
  unsub = store.subscribe(rerender);
  const onForced = () => draw(false);
  window.addEventListener('studyos:rerender', onForced);
  let cleanup = def.setup?.(el, () => draw(false));
  active = { el, unbind, cleanup: () => { window.removeEventListener('studyos:rerender', onForced); cleanup?.(); } };
  nav.classList.toggle('hide', def.nav === false);
  nav.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.dataset.t === tab));
  const go = nav.querySelector('[data-go]'); go.hidden = false;
}

function route() {
  if (!booted) return;
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  let name = parts[0] || 'home'; const arg = parts[1] ? decodeURIComponent(parts[1]) : null;
  if (!ROUTES[name]) name = 'home';
  if (name === 'chrono' && !L.current()) { location.replace('#/home'); return; }
  const [factory, tab] = ROUTES[name];
  mount(factory(arg), tab);
}

async function boot() {
  buildNav();
  try { await store.init(); } catch (e) {
    console.error(e);
    host.innerHTML = `<div class="screen"><div class="err-banner"><b>Stockage indisponible.</b><br>StudyOS a besoin du stockage du navigateur (IndexedDB). Désactive la navigation privée ou autorise le stockage, puis réessaie.</div><button class="btn" style="margin-top:16px" onclick="location.reload()">Réessayer</button></div>`;
    return;
  }
  applyTheme(store.getSetting('theme', 'auto'));
  window.addEventListener('hashchange', route);
  const afterName = async () => {
    await showWelcome(host, { name: store.getSetting('name', ''), ready: () => store.flush() });
    booted = true;
    const cur = L.current();
    if (cur && !/^#\/chrono/.test(location.hash)) location.replace('#/chrono'); else if (!location.hash || location.hash === '#/') location.replace('#/home');
    route();
    L.dailyReviewNotice();
  };
  if (!store.getSetting('name')) {
    booted = true;
    const def = nameScreen(async () => { teardown(); booted = false; location.replace('#/home'); await afterName(); });
    mount(def, ''); nav.classList.add('hide');
  } else await afterName();
}

// Service worker (hors ligne) : discret, jamais bloquant
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'nav') navigate(e.data.hash); });
}
window.addEventListener('error', (e) => console.error('[StudyOS]', e.error || e.message));
window.addEventListener('unhandledrejection', (e) => console.error('[StudyOS]', e.reason));
boot();
