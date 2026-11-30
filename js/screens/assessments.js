import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, subjectColor, emptyState, openSheet, chip, toast, haptic, navigate } from '../ui.js';
import { segTabs, tabAction } from './subjects.js';

const pad = (n) => String(n).padStart(2, '0');
const toDateInput = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fromDateInput = (v) => { const [y, m, d] = String(v).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1, 9, 0).getTime(); };
const numOrNull = (v) => { const s = String(v ?? '').trim().replace(',', '.'); if (s === '') return null; const n = Number(s); return Number.isFinite(n) && n >= 0 ? n : null; };

export function openAssessmentSheet({ assessment, upcoming = false, onSaved }) {
  const subs = L.subjects();
  if (!subs.length) { toast('Crée d’abord une matière.'); return; }
  const st = {
    subjectId: assessment?.subjectId ?? L.defaults().subjectId ?? subs[0].id, title: assessment?.title || (upcoming ? 'Partiel' : 'Devoir'),
    date: assessment?.date ?? (upcoming ? D.addDays(Date.now(), 7) : Date.now()), score: assessment?.score ?? '', max: assessment?.max ?? 20,
    chapterIds: [...(assessment?.chapterIds || [])], comment: assessment?.comment || '', upcoming: assessment ? !Number.isFinite(assessment.score) : upcoming,
  };
  const html = () => `<h2>${assessment ? 'Modifier' : st.upcoming ? 'Nouvelle échéance' : 'Nouveau devoir'}</h2>
    <div class="seg" style="margin-top:12px"><button class="${st.upcoming ? 'on' : ''}" data-act="kind" data-u="1">À venir</button><button class="${!st.upcoming ? 'on' : ''}" data-act="kind" data-u="0">Déjà passé</button></div>
    <div class="lbl">Matière</div><div class="chips scroll">${subs.map((s) => chip(s.name, s.id === st.subjectId, `data-act="subj" data-id="${s.id}"`, subjectColor(s.color ?? 0))).join('')}</div>
    <div class="opt"><div><div class="lbl">Intitulé</div><input class="field" data-f="title" maxlength="40" value="${esc(st.title)}"></div><div><div class="lbl">Date</div><input class="field" type="date" data-f="date" value="${toDateInput(st.date)}"></div></div>
    ${st.upcoming ? '' : `<div class="opt"><div><div class="lbl">Note</div><input class="field" data-f="score" inputmode="decimal" value="${esc(st.score)}" placeholder="ex. 14,5"></div><div><div class="lbl">Sur</div><input class="field" data-f="max" inputmode="decimal" value="${esc(st.max)}"></div></div>`}
    <div class="lbl">Chapitres concernés</div><div class="chips">${L.chaptersOf(st.subjectId).map((c) => chip(c.title, st.chapterIds.includes(c.id), `data-act="ch" data-id="${c.id}"`)).join('') || '<span class="small">Aucun chapitre dans cette matière.</span>'}</div>
    <div class="lbl">Commentaire (optionnel)</div><textarea class="field" data-f="comment" rows="2" maxlength="400">${esc(st.comment)}</textarea>
    ${assessment ? `<div style="margin-top:12px"><button class="link" data-act="del" style="color:var(--danger-tx)">Supprimer</button></div>` : ''}`;
  const redraw = () => { const sc = ctl.body.scrollTop; ctl.setHTML(html()); ctl.body.scrollTop = sc; };
  const ctl = openSheet(html(), { footer: `<button class="btn" data-act="save">${I.check} Enregistrer</button>`, actions: {
    kind: (el) => { st.upcoming = el.dataset.u === '1'; redraw(); },
    subj: (el) => { if (st.subjectId !== el.dataset.id) { st.subjectId = el.dataset.id; st.chapterIds = []; } redraw(); },
    ch: (el) => { const i = st.chapterIds.indexOf(el.dataset.id); i >= 0 ? st.chapterIds.splice(i, 1) : st.chapterIds.push(el.dataset.id); redraw(); },
    del: () => { ctl.close(); const { restore } = store.cascade('assessment', assessment.id); toast('Devoir supprimé', { undo: restore }); navigate('#/homework'); },
    save: () => {
      const score = st.upcoming ? null : numOrNull(st.score); const max = numOrNull(st.max);
      if (!st.upcoming && (score === null || !max || max <= 0)) { toast('Entre une note et le barème.', { error: true, ms: 2500 }); return; }
      if (!st.upcoming && score > max) { toast('La note dépasse le barème.', { error: true, ms: 2500 }); return; }
      haptic(15);
      const rec = store.put('assessments', { ...(assessment || {}), subjectId: st.subjectId, title: st.title.trim() || 'Devoir', date: st.date, score, max: st.upcoming ? (max || 20) : max, chapterIds: st.chapterIds, comment: st.comment.trim() });
      ctl.close(); onSaved?.(rec);
    } } });
  ctl.el.addEventListener('input', (e) => { const f = e.target.dataset?.f; if (!f) return; if (f === 'date') { if (e.target.value) st.date = fromDateInput(e.target.value); } else st[f] = e.target.value; });
}

export function homeworkScreen() {
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now(); const subs = new Map(L.subjects().map((s) => [s.id, s]));
      const all = store.all('assessments').sort((a, b) => b.date - a.date);
      const up = all.filter((a) => !Number.isFinite(a.score)).sort((a, b) => a.date - b.date); const past = all.filter((a) => Number.isFinite(a.score));
      const errs = store.all('errors');
      const card = (a, i) => { const e = errs.filter((x) => x.assessmentId === a.id); const sc = Number.isFinite(a.score);
        return `<a class="card rise" style="--i:${Math.min(i, 8)};margin-top:10px;display:flex;align-items:center;gap:14px" href="#/assessment/${a.id}">
          <div style="min-width:76px"><div class="head num" style="font-size:28px;line-height:1">${sc ? esc(+a.score.toFixed(2)) : '—'}<span style="font-size:14px;color:var(--tx3)">${sc ? '/' + esc(a.max) : ''}</span></div></div>
          <div style="flex:1;min-width:0"><div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.title)} · ${esc(subs.get(a.subjectId)?.name || '')}</div><div class="small" style="font-size:13px;color:var(--tx2)">${sc ? D.fmtDayShort(a.date) : (D.dayDiff(now, a.date) < 0 ? 'Date passée' : D.dayDiff(now, a.date) === 0 ? 'Aujourd’hui' : 'Dans ' + D.dayDiff(now, a.date) + ' j')}${e.length ? ' · ' + e.length + ' erreur' + (e.length > 1 ? 's' : '') : ''}</div></div>${I.chev}</a>`; };
      return `<div class="top rise"><div><h1 class="title">Devoirs</h1><div class="sub">Notes et analyse des erreurs</div></div><button class="icon-btn solid" data-act="add" aria-label="Ajouter un devoir">${I.plus}</button></div>
      ${segTabs('homework')}
      ${up.length ? `<div class="lbl" style="margin-top:18px">À venir</div>${up.map(card).join('')}` : ''}
      ${past.length ? `<div class="lbl" style="margin-top:18px">Notes</div>${past.map(card).join('')}` : ''}
      ${!all.length ? `<div class="card">${emptyState({ icon: I.list, text: 'Ajoute un devoir ou un partiel pour analyser tes erreurs et planifier tes révisions.', action: 'add', label: 'Ajouter un devoir' })}</div>` : ''}`;
    },
    actions: { ...tabAction, add: () => openAssessmentSheet({ upcoming: false }) },
  };
}

export function assessmentScreen(id) {
  return {
    nav: true, cls: '',
    render() {
      const a = store.get('assessments', id);
      if (!a) return `<div class="top"><a href="#/homework" class="icon-btn" aria-label="Retour">${I.back}</a></div>${emptyState({ icon: I.list, text: 'Ce devoir n’existe plus.' })}`;
      const sj = store.get('subjects', a.subjectId); const sc = Number.isFinite(a.score);
      const errs = store.all('errors').filter((e) => e.assessmentId === id); const chs = new Map(store.all('chapters').map((c) => [c.id, c]));
      const dist = D.errorDistribution(errs).filter((x) => x.n);
      const byCh = new Map(); errs.forEach((e) => { const k = e.chapterId || '_'; (byCh.get(k) || byCh.set(k, []).get(k)).push(e); });
      return `<div class="top rise"><a href="#/homework" class="icon-btn" aria-label="Retour">${I.back}</a><div style="flex:1;text-align:center" class="small">${esc(sj?.name || '')} · ${D.fmtDayShort(a.date)}</div><button class="icon-btn" data-act="edit" aria-label="Modifier">${I.edit}</button></div>
      <section class="hero rise" style="--i:1;justify-content:space-between"><div style="position:relative"><div class="l1">${esc(a.title)}</div><div class="big num" style="font-size:52px">${sc ? esc(+a.score.toFixed(2)) : '—'}<span style="font-size:20px;opacity:.7">${sc ? '/' + esc(a.max) : ''}</span></div>${a.comment ? `<div class="l2">${esc(a.comment)}</div>` : ''}</div>${sc && a.max > 0 ? `<div class="ring-pct" style="font-size:30px;position:relative">${D.pct(a.score / a.max)}%</div>` : ''}</section>
      <div class="lbl" style="margin-top:22px">Analyse des erreurs</div>
      ${errs.length ? `<div class="card flat rise">${[...byCh.entries()].map(([k, list]) => `<div style="padding:10px 0;border-top:1px solid var(--border)" class="errgrp"><div style="font-weight:600;margin-bottom:6px">${esc(chs.get(k)?.title || 'Général')}</div><div class="chips">${list.map((e) => `<button class="pill ${e.type === 'cours' ? 'bad' : 'warn'}" data-act="delErr" data-id="${e.id}" aria-label="Supprimer l’erreur ${esc(D.ERROR_TYPES.find((t) => t[0] === e.type)?.[1])}">${esc(D.ERROR_TYPES.find((t) => t[0] === e.type)?.[1])} ✕</button>`).join('')}</div></div>`).join('')}</div>
        <div class="read">${dist[0] ? 'Erreur la plus fréquente : ' + dist[0].label.toLowerCase() + ' (' + dist[0].n + ' sur ' + errs.length + ').' : ''}</div>` : '<p class="small">Aucune erreur enregistrée. Note ce qui t’a coûté des points pour mieux cibler tes révisions.</p>'}
      <button class="btn" style="margin-top:16px" data-act="addErr">${I.plus} Ajouter une erreur</button>
      <p class="small" style="margin-top:10px">Une erreur « maîtrise du cours » ajoute automatiquement une révision pour le chapitre.</p>`;
    },
    actions: {
      edit: () => { const a = store.get('assessments', id); if (a) openAssessmentSheet({ assessment: a }); },
      delErr: (el) => { const e = store.get('errors', el.dataset.id); if (!e) return; store.del('errors', e.id); toast('Erreur supprimée', { undo: () => store.put('errors', e) }); },
      addErr: () => openErrorSheet(id),
    },
  };
}

function openErrorSheet(aid) {
  const a = store.get('assessments', aid); if (!a) return;
  const chs = L.chaptersOf(a.subjectId); const st = { chapterId: a.chapterIds?.[0] ?? chs[0]?.id ?? null, type: 'comprehension', comment: '' };
  const html = () => `<h2>Ajouter une erreur</h2>
    <div class="lbl">Chapitre</div>${chs.length ? `<div class="chips">${chs.map((c) => chip(c.title, st.chapterId === c.id, `data-act="ch" data-id="${c.id}"`)).join('')}</div>` : '<p class="small">Aucun chapitre dans cette matière : l’erreur sera enregistrée sans chapitre.</p>'}
    <div class="lbl">Type d’erreur</div><div class="chips">${D.ERROR_TYPES.map(([k, l]) => chip(l, st.type === k, `data-act="ty" data-k="${k}"`)).join('')}</div>
    <div class="lbl">Commentaire (optionnel)</div><input class="field" data-f="comment" maxlength="200" value="${esc(st.comment)}">`;
  const redraw = () => { const sc = ctl.body.scrollTop; ctl.setHTML(html()); ctl.body.scrollTop = sc; };
  const ctl = openSheet(html(), { footer: `<button class="btn" data-act="save">${I.check} Ajouter</button>`, actions: {
    ch: (el) => { st.chapterId = el.dataset.id; redraw(); }, ty: (el) => { st.type = el.dataset.k; redraw(); },
    save: () => {
      haptic(15); const entries = [['errors', { assessmentId: aid, chapterId: st.chapterId, type: st.type, comment: st.comment.trim() }]];
      if (st.type === 'cours' && st.chapterId) {
        const tomorrow = D.startOfDay(D.addDays(Date.now(), 1));
        const already = store.all('reviews').some((r) => r.chapterId === st.chapterId && !r.result && r.due <= tomorrow);
        if (!already) entries.push(['reviews', { chapterId: st.chapterId, step: 1, due: tomorrow, result: null, doneAt: null }]);
      }
      store.putMany(entries); ctl.close(); toast(st.type === 'cours' && st.chapterId ? 'Erreur ajoutée · révision planifiée' : 'Erreur ajoutée', { ms: 3000 });
    } } });
  ctl.el.addEventListener('input', (e) => { if (e.target.dataset?.f === 'comment') st.comment = e.target.value; });
}
