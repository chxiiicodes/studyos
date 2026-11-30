import * as store from './db.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const haptic = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* optionnel */ } };
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const p = (d, extra = '') => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const I = {
  home: p('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),
  book: p('<path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 19.5A2 2 0 0 0 6 21.5h13"/>'),
  target: p('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'),
  chart: p('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  play: '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  stop: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
  gear: p('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  plus: p('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.4"'),
  minus: p('<path d="M5 12h14"/>', 'stroke-width="2.4"'),
  chev: p('<path d="M9 6l6 6-6 6"/>'),
  back: p('<path d="M15 6l-6 6 6 6"/>'),
  down: p('<path d="M6 9l6 6 6-6"/>'),
  check: p('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="2.6"'),
  close: p('<path d="M6 6l12 12M18 6L6 18"/>'),
  swap: p('<path d="M7 7h11l-3-3M17 17H6l3 3"/>', 'width="18" height="18"'),
  cal: p('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  trash: p('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  edit: p('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  search: p('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  down2: p('<path d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16"/>'),
  up2: p('<path d="M12 17V5m0 0L7 10m5-5l5 5M4 21h16"/>'),
  user: p('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  list: p('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  refresh: p('<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>'),
};

export const subjectColor = (i) => `var(--s${(((i | 0) % 8) + 8) % 8 + 1})`;

/** Anneau SVG : pct entre 0 et 1. */
export function ring({ size = 148, stroke = 14, pct = 0, mid = '', animate = true, label = '', color = '' }) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number.isFinite(pct) ? pct : 0));
  const dash = (v * C).toFixed(1);
  return `<div class="ringbox" style="width:${size}px;height:${size}px${color ? `;--ring:${color}` : ''}" role="img" aria-label="${esc(label)}">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>
      <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" style="stroke-dasharray:${animate ? '0' : dash} ${C.toFixed(1)}${v <= 0 ? ';opacity:0' : ''}" data-dash="${dash}" data-c="${C.toFixed(1)}"/>
    </svg><div class="mid">${mid}</div></div>`;
}
export function runRings(root, animate) {
  const els = $$('.ring-fg[data-dash]', root);
  if (!els.length) return;
  const apply = () => els.forEach((e) => { if (!animate) e.style.transition = 'none'; e.style.strokeDasharray = `${e.dataset.dash} ${e.dataset.c}`; });
  if (animate && !reduceMotion()) requestAnimationFrame(() => requestAnimationFrame(apply)); else apply();
}

export const rise = (i) => `style="--i:${i}"`;

export function emptyState({ icon = I.book, text, action = '', label = '' }) {
  return `<div class="empty"><div class="ic">${icon}</div><p>${esc(text)}</p>${action ? `<button class="btn sm" style="margin:0 auto" data-act="${action}">${esc(label)}</button>` : ''}</div>`;
}

export function skeleton() {
  return `<div class="sk" style="height:150px;margin-top:18px;border-radius:32px"></div><div class="sk" style="height:84px;margin-top:12px"></div><div class="sk" style="height:120px;margin-top:12px"></div>`;
}

export function stepper(key, label, value, sub = '') {
  return `<div class="step"><div class="nm">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
    <button data-act="step" data-key="${key}" data-d="-1" aria-label="Retirer un ${esc(label.toLowerCase())}">${I.minus}</button>
    <div class="val" aria-live="polite">${value}</div>
    <button class="plus" data-act="step" data-key="${key}" data-d="1" aria-label="Ajouter un ${esc(label.toLowerCase())}">${I.plus}</button>
    <button data-act="step" data-key="${key}" data-d="5" aria-label="Ajouter cinq ${esc(label.toLowerCase())}">+5</button></div>`;
}

export function chip(label, on, attrs = '', color = '') {
  return `<button class="chip${on ? ' on' : ''}" ${attrs} aria-pressed="${on ? 'true' : 'false'}">${color ? `<span class="dot" style="background:${color}"></span>` : ''}${esc(label)}</button>`;
}

/** Délégation d'événements : data-act="nom" → actions[nom](element, event). */
export function bind(root, actions) {
  const h = (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el || !root.contains(el)) return;
    const fn = actions[el.dataset.act];
    if (fn) { ev.preventDefault?.(); fn(el, ev); }
  };
  root.addEventListener('click', h);
  return () => root.removeEventListener('click', h);
}

// ---------- Toasts ----------
let toastTimer = null;
export function toast(msg, { undo = null, ms = 5000, error = false } = {}) {
  const root = $('#toast-root');
  root.innerHTML = '';
  clearTimeout(toastTimer);
  const t = document.createElement('div');
  t.className = 'toast' + (error ? ' err' : '');
  t.setAttribute('role', 'status');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-u>Annuler</button>' : ''}`;
  root.appendChild(t);
  if (undo) t.querySelector('[data-u]').onclick = () => { clearTimeout(toastTimer); root.innerHTML = ''; haptic(15); undo(); };
  toastTimer = setTimeout(() => { root.innerHTML = ''; }, ms);
}
store.setErrorHandler(() => toast('Sauvegarde impossible : espace de stockage plein ou bloqué.', { error: true, ms: 8000 }));

// ---------- Bottom sheets ----------
const stack = [];
let historyDepth = 0;
export function openSheet(html, { onMount, onClose, footer = '', actions = {} } = {}) {
  const root = $('#sheet-root');
  const back = document.createElement('div'); back.className = 'backdrop';
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = `<div class="grab"></div><div class="body">${html}</div>${footer ? `<div class="foot">${footer}</div>` : ''}`;
  root.append(back, sh);
  let closed = false;
  const ctl = {
    el: sh, body: $('.body', sh), foot: $('.foot', sh),
    setHTML(h) { ctl.body.innerHTML = h; },
    setFooter(h) { if (ctl.foot) ctl.foot.innerHTML = h; },
    close(opts = {}) {
      if (closed) return; closed = true;
      const i = stack.indexOf(ctl); if (i >= 0) stack.splice(i, 1);
      sh.classList.add('closing'); back.classList.add('closing');
      setTimeout(() => { sh.remove(); back.remove(); }, reduceMotion() ? 0 : 200);
      if (!opts.fromPop && historyDepth > 0) { historyDepth--; ctl._skipPop = true; skipNextPop++; history.back(); }
      else if (opts.fromPop && historyDepth > 0) historyDepth--;
      onClose?.();
    },
  };
  back.onclick = () => ctl.close();
  const unbind = bind(sh, { close: () => ctl.close(), ...actions });
  stack.push(ctl);
  history.pushState({ sheet: 1 }, ''); historyDepth++;
  onMount?.(ctl);
  const first = sh.querySelector('[autofocus]'); if (first) setTimeout(() => first.focus(), 260);
  ctl.unbind = unbind;
  return ctl;
}
let skipNextPop = 0;
window.addEventListener('popstate', () => {
  if (skipNextPop > 0) { skipNextPop--; return; }
  const top = stack[stack.length - 1];
  if (top) top.close({ fromPop: true });
});
export function closeAllSheets() { while (stack.length) { const t = stack[stack.length - 1]; t.close(); } }
export const sheetOpen = () => stack.length > 0;

export function download(name, text, type = 'application/json') {
  const blob = new Blob([text], { type: type + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Attend que les fermetures de sheets (history.back) soient terminées avant de naviguer. */
export function settled() {
  return new Promise((res) => { const t = () => (skipNextPop === 0 ? res() : setTimeout(t, 20)); setTimeout(t, 0); });
}
export async function navigate(hash) {
  closeAllSheets();
  await settled();
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash;
}
