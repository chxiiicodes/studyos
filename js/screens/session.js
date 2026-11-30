import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { $, esc, I, ring, runRings, openSheet, chip, stepper, toast, haptic, subjectColor, navigate, emptyState } from '../ui.js';

const pad = (n) => String(n).padStart(2, '0');
export const toLocalInput = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function chapterOptions(sid) {
  const all = L.chaptersOf(sid);
  const tops = all.filter((c) => !c.parentId);
  const out = [];
  for (const t of tops) { out.push([t.id, t.title]); all.filter((c) => c.parentId === t.id).forEach((c) => out.push([c.id, '↳ ' + c.title])); }
  all.filter((c) => c.parentId && !tops.find((t) => t.id === c.parentId)).forEach((c) => out.push([c.id, c.title]));
  return out;
}

/** Sheet de fin / édition / saisie rétroactive d'une session. mode: 'finish' | 'edit' | 'new'. */
export function openSessionSheet({ session, mode, onSaved }) {
  const isNew = mode !== 'edit';
  const now = Date.now();
  const d = L.defaults();
  const st = {
    id: session?.id, subjectId: session?.subjectId ?? d.subjectId, chapterId: session?.chapterId ?? null, type: session?.type || d.type,
    ex: { i: session?.ex?.i | 0, a: session?.ex?.a | 0, f: session?.ex?.f | 0 }, summary: session?.summary || '',
    startedAt: session?.startedAt ?? (now - 60 * 60000), endedAt: session?.endedAt ?? now,
    concentration: session?.concentration ?? null, difficulty: session?.difficulty ?? null,
    pick: false, time: mode === 'new', saving: false,
  };
  if (mode === 'new') { st.endedAt = now; st.startedAt = now - 60 * 60000; }
  const minutes = () => Math.max(0, Math.round((st.endedAt - st.startedAt) / 60000));
  const persistDraft = () => { if (mode === 'finish' && st.id) store.put('sessions', { ...store.get('sessions', st.id), subjectId: st.subjectId, chapterId: st.chapterId, type: st.type, ex: { ...st.ex }, summary: st.summary, concentration: st.concentration, difficulty: st.difficulty, startedAt: st.startedAt, endedAt: st.endedAt, status: 'draft' }, { silent: true }); };

  const html = () => {
    const sj = store.get('subjects', st.subjectId); const ch = st.chapterId ? store.get('chapters', st.chapterId) : null;
    const tot = D.exTotal(st.ex); const autonomy = tot > 0 ? Math.round((st.ex.i / tot) * 100) : null;
    const subs = L.subjects();
    return `
    <h2>${mode === 'finish' ? 'Bravo, session terminée' : mode === 'new' ? 'Ajouter une session passée' : 'Modifier la session'}</h2>
    <button class="row" style="min-height:48px;margin-top:4px" data-act="togglePick" aria-expanded="${st.pick}">
      <span class="grow small" style="font-size:14px;color:var(--tx2)"><b style="color:var(--tx)">${D.fmtDur(minutes())}</b> · ${esc(sj?.name || 'Choisir une matière')}${ch ? ' · ' + esc(ch.title) : ''}</span>
      <span class="link">${st.pick ? 'Fermer' : 'Modifier'}</span></button>
    ${st.pick || !sj ? `<div class="lbl" style="margin-top:6px">Matière</div>
      <div class="chips scroll">${subs.map((s) => chip(s.name, s.id === st.subjectId, `data-act="subj" data-id="${s.id}"`, subjectColor(L.subjectIndex(s.id)))).join('')}</div>
      ${sj ? `<div class="lbl">Chapitre</div><div class="chips scroll">${chip('Aucun', !st.chapterId, 'data-act="chap" data-id=""')}${chapterOptions(st.subjectId).map(([id, t]) => chip(t, id === st.chapterId, `data-act="chap" data-id="${id}"`)).join('')}</div>` : ''}` : ''}
    <div class="lbl">Type de travail</div>
    <div class="chips">${D.TYPES.map(([k, l]) => chip(l, st.type === k, `data-act="type" data-k="${k}"`)).join('')}</div>
    <div class="lbl" style="margin-bottom:0">Exercices</div>
    ${stepper('i', 'Indépendants', st.ex.i, 'réussis sans aide')}${stepper('a', 'Assistés', st.ex.a, 'avec un indice ou la correction')}${stepper('f', 'Échoués', st.ex.f, 'non réussis')}
    <div class="small" style="margin:2px 0 0" aria-live="polite">Total ${tot} · ${autonomy === null ? 'aucun exercice compté' : autonomy + ' % sans aide'}</div>
    <div class="lbl">De quoi c’était ?</div>
    <textarea class="field" data-f="summary" rows="3" maxlength="600" placeholder="ex. séries de Fourier, exos 3-7, bloqué sur la convergence normale">${esc(st.summary)}</textarea>
    <details class="more" ${st.time ? 'open' : ''}><summary data-act="noop">Plus de détails</summary>
      <div class="lbl" style="margin-top:0">Début</div>
      <input class="field" type="datetime-local" data-f="start" value="${toLocalInput(st.startedAt)}" max="${toLocalInput(now + 60000)}">
      <div class="lbl">Durée</div>
      <div class="step" style="min-height:56px"><button data-act="dur" data-d="-5" aria-label="Retirer 5 minutes">${I.minus}</button><div class="val grow" style="flex:1;font-size:22px">${D.fmtDur(minutes())}</div>
      <button class="plus" data-act="dur" data-d="5" aria-label="Ajouter 5 minutes">${I.plus}</button><button data-act="dur" data-d="15">+15</button></div>
      <div class="lbl">Concentration (optionnel)</div>
      <div class="rate">${[1, 2, 3, 4, 5].map((n) => `<button class="${st.concentration === n ? 'on' : ''}" data-act="rate" data-k="concentration" data-n="${n}" aria-label="Concentration ${n} sur 5">${n}</button>`).join('')}</div>
      <div class="lbl">Difficulté (optionnel)</div>
      <div class="rate">${[1, 2, 3, 4, 5].map((n) => `<button class="${st.difficulty === n ? 'on' : ''}" data-act="rate" data-k="difficulty" data-n="${n}" aria-label="Difficulté ${n} sur 5">${n}</button>`).join('')}</div>
    </details>
    ${mode !== 'new' ? `<div style="margin-top:14px"><button class="link" data-act="discard" style="color:var(--danger-tx)">Supprimer cette session</button></div>` : ''}`;
  };
  const footer = () => `<button class="btn" data-act="save" ${st.subjectId && (mode !== 'new' || minutes() >= 1) ? '' : 'disabled'}>${I.check} Enregistrer la session</button>`;

  const ctl = openSheet(html(), { footer: footer(), onClose: () => { if (!persistedClosed) persistDraft(); },
    actions: {
      noop: () => {},
      togglePick: () => { st.pick = !st.pick; redraw(); },
      subj: (el) => { if (st.subjectId !== el.dataset.id) { st.subjectId = el.dataset.id; st.chapterId = null; } persistDraft(); redraw(); },
      chap: (el) => { st.chapterId = el.dataset.id || null; persistDraft(); redraw(); },
      type: (el) => { st.type = el.dataset.k; persistDraft(); redraw(); },
      step: (el) => { const k = el.dataset.key; st.ex[k] = Math.max(0, Math.min(999, st.ex[k] + Number(el.dataset.d))); haptic(8); persistDraft(); redraw(); },
      dur: (el) => { const m = Math.max(0, minutes() + Number(el.dataset.d)); st.endedAt = st.startedAt + m * 60000; st.time = true; persistDraft(); redraw(); },
      rate: (el) => { const k = el.dataset.k, n = Number(el.dataset.n); st[k] = st[k] === n ? null : n; st.time = true; persistDraft(); redraw(); },
      discard: () => {
        if (!st.id) return;
        persistedClosed = true; const { restore } = store.cascade('session', st.id); ctl.close(); L.closeNotif();
        toast('Session supprimée', { undo: () => { restore(); } }); navigate('#/home');
      },
      save: () => {
        if (st.saving || !st.subjectId) return; st.saving = true; haptic(20);
        const base = session ? store.get('sessions', session.id) || session : {};
        const rec = L.saveSession({ ...base, id: st.id, subjectId: st.subjectId, chapterId: st.chapterId, type: st.type, ex: st.ex, summary: st.summary.trim(), concentration: st.concentration, difficulty: st.difficulty, startedAt: st.startedAt, endedAt: st.endedAt }, { isNew });
        L.closeNotif();
        toast(isNew && rec.chapterId ? 'Session enregistrée · révisions planifiées' : 'Session enregistrée', { ms: 3500 });
        persistedClosed = true; ctl.close(); onSaved?.(rec);
      },
    } });
  let persistedClosed = false;
  const redraw = () => {
    const sc = ctl.body.scrollTop; const open = ctl.body.querySelector('details.more')?.open; if (open) st.time = true;
    ctl.setHTML(html()); ctl.setFooter(footer()); ctl.body.scrollTop = sc;
  };
  let t = null;
  ctl.el.addEventListener('input', (e) => {
    const f = e.target.dataset?.f; if (!f) return;
    if (f === 'summary') { st.summary = e.target.value; clearTimeout(t); t = setTimeout(persistDraft, 350); }
    if (f === 'start' && e.target.value) {
      const v = new Date(e.target.value).getTime(); if (Number.isFinite(v)) { const m = minutes(); st.startedAt = v; st.endedAt = v + m * 60000; persistDraft(); }
    }
  });
  ctl.el.addEventListener('change', (e) => { if (e.target.dataset?.f === 'start') { st.time = true; redraw(); } });
  return ctl;
}

/** Changer matière / chapitre de la session en cours. */
export function openPicker(session) {
  let sid = session.subjectId;
  const html = () => `<h2>Changer de chapitre</h2>
    <div class="lbl" style="margin-top:14px">Matière</div>
    <div class="chips scroll">${L.subjects().map((s) => chip(s.name, s.id === sid, `data-act="s" data-id="${s.id}"`, subjectColor(L.subjectIndex(s.id)))).join('')}</div>
    <div class="lbl">Chapitre</div>
    <div class="chips">${chip('Aucun chapitre', session.subjectId === sid && !session.chapterId, 'data-act="c" data-id=""')}${chapterOptions(sid).map(([id, t]) => chip(t, session.chapterId === id, `data-act="c" data-id="${id}"`)).join('')}</div>
    ${chapterOptions(sid).length === 0 ? '<p class="small" style="margin-top:8px">Cette matière n’a pas encore de chapitre. Tu pourras en ajouter depuis la fiche de la matière.</p>' : ''}`;
  const ctl = openSheet(html(), { actions: {
    s: (el) => { sid = el.dataset.id; ctl.setHTML(html()); },
    c: (el) => { const cur = store.get('sessions', session.id); if (!cur) return; store.put('sessions', { ...cur, subjectId: sid, chapterId: el.dataset.id || null }); session = { ...session, subjectId: sid, chapterId: el.dataset.id || null }; haptic(10); ctl.close(); },
  } });
}

/** Écran chrono (session en cours ou brouillon figé). */
export function chronoScreen() {
  let timer = null, wake = null, vis = null, opened = false;
  const sess = () => L.current();
  const label = (s) => { const sj = store.get('subjects', s.subjectId); const ch = s.chapterId ? store.get('chapters', s.chapterId) : null; return { sj, ch }; };
  return {
    nav: false, cls: 'chrono nonav noanim-rise', noRerender: false,
    render() {
      const s = sess();
      if (!s) return '';
      const { sj, ch } = label(s); const draft = s.status === 'draft';
      const ms = D.sessionMs(s, Date.now());
      return `<div class="halo"></div>
      <div class="top" style="position:relative"><a href="#/home" class="icon-btn" aria-label="Réduire">${I.down}</a>
        <div class="pillc"><span class="dot" style="background:${subjectColor(L.subjectIndex(s.subjectId))}"></span><span class="tx">${esc(sj?.name || 'Matière')}${ch ? ' · ' + esc(ch.title) : ''}</span></div><div style="width:48px"></div></div>
      <div style="position:relative;margin:48px auto 0;width:min(300px,78vw);display:flex;justify-content:center">
        ${ring({ size: 300, stroke: 12, pct: (ms % 3600000) / 3600000, animate: false, label: 'Progression sur l’heure en cours', mid: `<div style="font-size:14px;color:var(--on-timer2)">${draft ? 'Session terminée' : 'Session en cours'}</div><div class="time num" id="clock">${D.fmtClock(ms)}</div><div style="margin-top:6px;font-size:14px;color:var(--on-timer2)">Début à ${D.fmtHour(s.startedAt)}</div>` })}</div>
      ${draft ? '' : `<div style="position:relative;margin-top:32px;display:flex;justify-content:center"><button class="swap" data-act="change">${I.swap} Changer de chapitre</button></div>`}
      <div class="fixed-bottom" style="flex-direction:column;gap:14px"><button class="btn" style="height:68px" data-act="stop">${draft ? I.check + ' Enregistrer la session' : I.stop + ' Terminer la session'}</button>
        <div class="small" style="text-align:center;color:var(--on-timer2)">Ton temps est sauvegardé même si tu fermes l’app</div></div>`;
    },
    actions: {
      change: () => { const s = sess(); if (s) openPicker(s); },
      stop: () => {
        let s = sess(); if (!s) return; haptic(20);
        if (s.status === 'running') s = L.stopSession(s);
        openSessionSheet({ session: s, mode: 'finish', onSaved: () => navigate('#/home') });
      },
    },
    setup(root) {
      const s0 = sess();
      if (!s0) { navigate('#/home'); return; }
      const tick = () => {
        const s = sess(); if (!s) return;
        const ms = D.sessionMs(s, Date.now());
        const c = $('#clock', root); if (c) c.textContent = D.fmtClock(ms);
        const fg = $('.ring-fg', root); if (fg) { const C = Number(fg.dataset.c); fg.style.strokeDasharray = `${(((ms % 3600000) / 3600000) * C).toFixed(1)} ${C}`; }
      };
      const loop = () => { tick(); if (sess()?.status === 'running' && !document.hidden) timer = setTimeout(loop, 1000 - (Date.now() % 1000) + 5); };
      vis = () => { clearTimeout(timer); if (!document.hidden) { loop(); requestWake(); } };
      document.addEventListener('visibilitychange', vis);
      const requestWake = async () => { try { if (store.getSetting('wake', true) && 'wakeLock' in navigator && !document.hidden && sess()?.status === 'running') { wake = await navigator.wakeLock.request('screen'); } } catch { /* optionnel */ } };
      requestWake(); loop(); tick();
      if (s0.status === 'draft' && !opened) { opened = true; setTimeout(() => openSessionSheet({ session: s0, mode: 'finish', onSaved: () => navigate('#/home') }), 150); }
      return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', vis); try { wake?.release(); } catch { /* ignore */ } };
    },
  };
}

/** Historique + recherche texte + saisie rétroactive. */
export function historyScreen() {
  let q = '';
  return {
    nav: true, cls: '',
    render() {
      const subs = L.subjects(); const chs = store.all('chapters');
      const list = D.searchSessions(store.all('sessions'), subs, chs, q).slice(0, 200);
      const sj = new Map(subs.map((s) => [s.id, s])); const ch = new Map(chs.map((c) => [c.id, c]));
      let last = '';
      const rows = list.map((s) => {
        const k = D.dayKey(s.startedAt); const head = k !== last ? `<div class="lbl" style="margin:16px 0 4px">${D.fmtDayLong(s.startedAt)}</div>` : ''; last = k;
        const tot = D.exTotal(s.ex);
        return head + `<button class="card rise" style="margin-top:8px;padding:14px 16px;width:100%;text-align:left" data-act="edit" data-id="${s.id}">
          <div style="display:flex;align-items:center;gap:10px"><span class="dot" style="background:${subjectColor(L.subjectIndex(s.subjectId))}"></span><b style="font-size:16px">${esc(sj.get(s.subjectId)?.name || 'Matière supprimée')}</b><span class="small" style="margin-left:auto">${D.fmtDur(D.sessionMin(s, Date.now()))}</span></div>
          <div class="small" style="margin-top:4px">${esc(ch.get(s.chapterId)?.title || 'Sans chapitre')} · ${esc(D.TYPES.find((t) => t[0] === s.type)?.[1] || '')}${tot ? ' · ' + tot + ' exos (' + s.ex.i + ' seul)' : ''}</div>
          ${s.summary ? `<div style="margin-top:6px;font-size:14px;color:var(--tx2);line-height:1.4">${esc(s.summary)}</div>` : ''}</button>`;
      }).join('');
      return `<div class="top"><a href="#/home" class="icon-btn" aria-label="Retour">${I.back}</a><h1 class="title" style="flex:1;font-size:24px">Historique</h1><button class="icon-btn solid" data-act="add" aria-label="Ajouter une session passée">${I.plus}</button></div>
      <div style="position:relative;margin-top:14px"><input class="field" id="q" type="search" placeholder="Rechercher dans les résumés…" value="${esc(q)}" style="padding-left:46px" aria-label="Rechercher"><span style="position:absolute;left:14px;top:14px;color:var(--tx3)">${I.search}</span></div>
      ${rows || emptyState({ icon: I.list, text: q ? 'Aucune session ne correspond à ta recherche.' : 'Aucune session enregistrée pour l’instant.', action: q ? '' : 'add', label: 'Ajouter une session passée' })}`;
    },
    actions: {
      add: () => { if (!L.subjects().length) { toast('Crée d’abord une matière.'); return; } openSessionSheet({ session: null, mode: 'new' }); },
      edit: (el) => { const s = store.get('sessions', el.dataset.id); if (s) openSessionSheet({ session: s, mode: 'edit' }); },
    },
    setup(root, rerender) {
      root.addEventListener('input', (e) => { if (e.target.id === 'q') { q = e.target.value; const pos = e.target.selectionStart; rerender(); const n = $('#q', root); n?.focus(); n?.setSelectionRange(pos, pos); } });
    },
  };
}
