import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { $, esc, I, ring, subjectColor, emptyState, openSheet, chip, toast, haptic, navigate } from '../ui.js';
import { openSessionSheet } from './session.js';

export const segTabs = (active) => `<div class="seg" role="tablist"><button class="${active === 'subjects' ? 'on' : ''}" role="tab" aria-selected="${active === 'subjects'}" data-act="tab" data-to="#/subjects">Sujets</button><button class="${active === 'homework' ? 'on' : ''}" role="tab" aria-selected="${active === 'homework'}" data-act="tab" data-to="#/homework">Devoirs</button></div>`;
export const tabAction = { tab: (el) => { location.hash = el.dataset.to; } };

export function openSubjectSheet({ subject, onSaved }) {
  const st = { domain: subject?.domain || store.getSetting('lastDomain', 'Études'), custom: '', name: subject?.name || '', teacher: subject?.teacher || '', coef: subject?.coef ?? '', hours: subject?.hours ?? '', color: subject?.color ?? L.subjects().length % 8 };
  const html = () => `<h2>${subject ? 'Modifier le sujet' : 'Nouveau sujet'}</h2>
    <div class="lbl">Nom</div><input class="field" data-f="name" ${subject ? '' : 'autofocus'} maxlength="40" placeholder="ex. Analyse 3" value="${esc(st.name)}" autocapitalize="sentences">
    <div class="lbl">Domaine</div><div class="chips" style="flex-wrap:wrap">${L.domains().map((d) => `<button class="chip${st.domain === d && !st.custom.trim() ? ' on' : ''}" data-act="dom" data-d="${esc(d)}" aria-pressed="${st.domain === d && !st.custom.trim()}">${esc(d)}</button>`).join('')}</div>
    <input class="field" data-f="custom" maxlength="24" placeholder="Autre domaine (ex. Physique, Droit…)" value="${esc(st.custom)}" style="margin-top:8px" aria-label="Autre domaine">
    <div class="lbl">Couleur</div><div class="swatches">${Array.from({ length: 8 }, (_, i) => `<button class="sw${st.color === i ? ' on' : ''}" style="background:${subjectColor(i)}" data-act="color" data-i="${i}" aria-label="Couleur ${i + 1}" aria-pressed="${st.color === i}"></button>`).join('')}</div>
    <details class="more" ${subject?.teacher || subject?.coef || subject?.hours ? 'open' : ''}><summary data-act="noop">Plus de détails (enseignant, coefficient, volume horaire)</summary>
      <div class="lbl" style="margin-top:0">Enseignant</div><input class="field" data-f="teacher" maxlength="40" value="${esc(st.teacher)}">
      <div class="opt"><div><div class="lbl">Coefficient</div><input class="field" data-f="coef" inputmode="decimal" value="${esc(st.coef)}" placeholder="ex. 3"></div><div><div class="lbl">Volume horaire (h)</div><input class="field" data-f="hours" inputmode="numeric" value="${esc(st.hours)}" placeholder="ex. 40"></div></div></details>
    ${subject ? `<div style="margin-top:12px"><button class="link" data-act="del" style="color:var(--danger-tx)">Supprimer ce sujet</button></div>` : ''}`;
  const num = (v) => { const n = Number(String(v).replace(',', '.')); return String(v).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null; };
  const ctl = openSheet(html(), { footer: `<button class="btn" data-act="save">${I.check} ${subject ? 'Enregistrer' : 'Créer le sujet'}</button>`, actions: {
    noop: () => {},
    dom: (el) => { st.domain = el.dataset.d; st.custom = ''; const sc = ctl.body.scrollTop; const n = st.name; ctl.setHTML(html()); ctl.body.scrollTop = sc; const f = ctl.el.querySelector('[data-f=name]'); if (f) f.value = n; },
    color: (el) => { st.color = Number(el.dataset.i); haptic(8); const sc = ctl.body.scrollTop; ctl.setHTML(html()); ctl.body.scrollTop = sc; },
    del: () => { ctl.close(); const { restore } = store.cascade('subject', subject.id); toast('Sujet supprimée', { undo: restore }); navigate('#/subjects'); },
    save: () => {
      const name = st.name.trim(); if (!name) { toast('Donne un nom au sujet.', { error: true, ms: 2500 }); return; }
      haptic(15);
      const domain = st.custom.trim() || st.domain; store.setSetting('lastDomain', domain);
      const rec = store.put('subjects', { ...(subject || {}), name, domain, teacher: st.teacher.trim(), coef: num(st.coef), hours: num(st.hours), color: st.color, semesterId: subject?.semesterId ?? store.getSetting('semesterId', null) });
      ctl.close(); onSaved?.(rec);
    } } });
  ctl.el.addEventListener('input', (e) => { const f = e.target.dataset?.f; if (f) st[f] = e.target.value; });
  ctl.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') ctl.el.querySelector('[data-act=save]').click(); });
}

export function openChapterSheet({ subjectId, chapter, parentId = null }) {
  const st = { title: chapter?.title || '', parentId: chapter ? chapter.parentId || null : parentId };
  const tops = () => L.chaptersOf(subjectId).filter((c) => !c.parentId && c.id !== chapter?.id);
  const hasKids = chapter && store.all('chapters').some((c) => c.parentId === chapter.id);
  const html = () => `<h2>${chapter ? 'Modifier' : st.parentId ? 'Nouvelle section' : 'Nouveau chapitre'}</h2>
    <div class="lbl">Titre</div><input class="field" data-f="title" autofocus maxlength="80" placeholder="ex. Séries de Fourier" value="${esc(st.title)}" autocapitalize="sentences">
    ${hasKids ? '' : `<div class="lbl">Rangé dans</div><div class="chips scroll">${chip('Chapitre principal', !st.parentId, 'data-act="par" data-id=""')}${tops().map((c) => chip(c.title, st.parentId === c.id, `data-act="par" data-id="${c.id}"`)).join('')}</div>`}
    ${chapter ? `<div style="margin-top:12px"><button class="link" data-act="del" style="color:var(--danger-tx)">Supprimer</button></div>` : ''}`;
  const ctl = openSheet(html(), { footer: `<button class="btn" data-act="save">${I.check} Enregistrer</button>`, actions: {
    par: (el) => { st.parentId = el.dataset.id || null; const sc = ctl.body.scrollTop; ctl.setHTML(html()); ctl.body.scrollTop = sc; },
    del: () => { ctl.close(); L.removeWithUndo('chapter', chapter.id, 'Chapitre supprimé'); navigate('#/subject/' + subjectId); },
    save: () => {
      const title = st.title.trim(); if (!title) { toast('Donne un titre.', { error: true, ms: 2500 }); return; }
      haptic(15);
      const n = L.chaptersOf(subjectId).length;
      store.put('chapters', { ...(chapter || { statut: 'nonCommence', statutAt: null, feeling: null, order: n }), subjectId, title, parentId: st.parentId });
      ctl.close();
    } } });
  ctl.el.addEventListener('input', (e) => { if (e.target.dataset?.f === 'title') st.title = e.target.value; });
  ctl.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') ctl.el.querySelector('[data-act=save]').click(); });
}

function subjectStats(sid, now) {
  const sessions = L.doneSessions().filter((s) => s.subjectId === sid);
  const chIds = new Set(L.chaptersOf(sid).map((c) => c.id));
  const due = D.dueReviews(store.all('reviews'), now).filter((r) => chIds.has(r.chapterId)).length;
  return { m: D.mastery(sessions, 20), minutes: sessions.reduce((t, s) => t + D.sessionMin(s, now), 0), n: sessions.length, due, chapters: chIds.size };
}

export function subjectsScreen() {
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now(); const allSubs = L.subjects(); const doms = L.domains(true); let flt = store.getSetting('domainFilter', ''); if (!doms.includes(flt)) flt = '';
      const subs = flt ? allSubs.filter((s) => L.domainOf(s) === flt) : allSubs;
      const sem = store.get('semesters', store.getSetting('semesterId', null));
      const cards = subs.map((s, i) => {
        const x = subjectStats(s.id, now); const lab = D.masteryLabel(x.m);
        const badge = x.due ? `<span class="pill warn">${x.due} à réviser</span>` : lab === 'renforcer' ? '<span class="pill warn">À renforcer</span>' : lab === 'solide' ? '<span class="pill ok">Solide</span>' : !x.m.enough && x.n ? '<span class="pill mute">Données insuffisantes</span>' : '';
        return `<a class="subj-card rise" style="--c:${subjectColor(s.color ?? i)};--i:${Math.min(i, 8)}" href="#/subject/${s.id}">
          ${ring({ size: 56, stroke: 6, pct: x.m.enough ? x.m.pct : 0, animate: false, color: subjectColor(s.color ?? i), label: x.m.enough ? 'Maîtrise ' + D.pct(x.m.pct) + ' %' : 'Maîtrise : données insuffisantes', mid: `<span class="ring-pct" style="font-size:${x.m.enough ? 14 : 16}px">${x.m.enough ? D.pct(x.m.pct) + '%' : '—'}</span>` })}
          <div style="flex:1;min-width:0"><div style="font-size:16px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</div><div class="small" style="font-size:13px;color:var(--tx2);margin-top:2px">${x.chapters} chapitre${x.chapters > 1 ? 's' : ''} · ${x.m.total} exercice${x.m.total > 1 ? 's' : ''}</div></div>${badge}</a>`;
      }).join('');
      return `<div class="top rise"><div><h1 class="title">Sujets</h1><div class="sub">${esc(!flt && doms.length > 1 ? 'Tous les domaines' : (flt || doms[0] || 'Études') === 'Études' ? (sem?.name || 'Semestre') : (flt || doms[0]))} · ${subs.length} sujet${subs.length > 1 ? 's' : ''}</div></div><button class="icon-btn solid" data-act="add" aria-label="Ajouter un sujet">${I.plus}</button></div>
      ${segTabs('subjects')}
      ${doms.length > 1 ? `<div class="chips scroll rise" style="margin-top:12px" role="group" aria-label="Domaine">${chip('Tous', !flt, 'data-act="flt" data-d=""')}${doms.map((d) => chip(d, flt === d, `data-act="flt" data-d="${esc(d)}"`)).join('')}</div>` : ''}
      <div class="small rise" style="margin:12px 0 0">L’anneau montre la maîtrise : exercices réussis sans aide. Il apparaît à partir de ${D.MIN_EXERCISES} exercices.</div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">${cards || `<div class="card">${emptyState({ icon: I.book, text: 'Aucun sujet pour l’instant.', action: 'add', label: 'Créer un sujet' })}</div>`}</div>`;
    },
    actions: { ...tabAction, add: () => openSubjectSheet({}), flt: (el) => { store.setSetting('domainFilter', el.dataset.d); } },
  };
}

const collapsed = new Set();
export function subjectScreen(id) {
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now(); const s = store.get('subjects', id);
      if (!s) return `<div class="top"><a href="#/subjects" class="icon-btn" aria-label="Retour">${I.back}</a></div>${emptyState({ icon: I.book, text: 'Ce sujet n’existe plus.' })}`;
      const x = subjectStats(id, now); const all = L.chaptersOf(id);
      const tops = all.filter((c) => !c.parentId); const kids = (p) => all.filter((c) => c.parentId === p);
      const orphans = all.filter((c) => c.parentId && !tops.find((t) => t.id === c.parentId));
      const row = (c, child) => { const info = D.chapterInfo(c, store.all('sessions'), store.all('reviews'), store.all('errors'), now); const k = child ? [] : kids(c.id);
        return `<div class="row" style="${child ? 'padding-left:24px;' : ''}">
          ${k.length ? `<button data-act="fold" data-id="${c.id}" class="icon-btn" style="width:40px;height:40px;border:0;box-shadow:none;background:transparent" aria-label="${collapsed.has(c.id) ? 'Déplier' : 'Replier'}" aria-expanded="${!collapsed.has(c.id)}"><span style="transform:rotate(${collapsed.has(c.id) ? 0 : 90}deg);display:block;transition:transform .15s">${I.chev}</span></button>` : ''}
          <a class="grow" href="#/chapter/${c.id}" style="min-height:48px;display:flex;flex-direction:column;justify-content:center"><span class="t" style="display:block">${esc(c.title)}</span><span class="d" style="display:block">${info.m.total ? info.m.total + ' exos' + (info.m.enough ? ' · ' + D.pct(info.m.pct) + ' % sans aide' : ' · données insuffisantes') : 'Pas encore d’exercices'}</span></a>
          <button class="status s${D.STATUTS.findIndex((t) => t[0] === c.statut)}" data-act="cycle" data-id="${c.id}" aria-label="Statut : ${D.STATUTS.find((t) => t[0] === c.statut)?.[1]}. Toucher pour changer">${D.STATUTS.find((t) => t[0] === c.statut)?.[2]}</button></div>`; };
      const tree = tops.map((c) => row(c, false) + (collapsed.has(c.id) ? '' : kids(c.id).map((k) => row(k, true)).join(''))).join('') + orphans.map((c) => row(c, true)).join('');
      return `<div class="top rise"><a href="#/subjects" class="icon-btn" aria-label="Retour">${I.back}</a><div style="flex:1;min-width:0;text-align:center"><h1 class="title" style="font-size:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</h1></div><button class="icon-btn" data-act="edit" aria-label="Modifier le sujet">${I.edit}</button></div>
      <section class="hero rise" style="--i:1;margin-top:14px">
        ${ring({ size: 96, stroke: 11, pct: x.m.enough ? x.m.pct : 0, label: 'Maîtrise', mid: `<div class="ring-pct" style="font-size:22px">${x.m.enough ? D.pct(x.m.pct) + '%' : '—'}</div>` })}
        <div style="flex:1;min-width:0;position:relative"><div class="l1">${x.m.enough ? 'Exercices sans aide' : 'Maîtrise : données insuffisantes'}</div><div class="big num" style="font-size:28px">${D.fmtDur(x.minutes)}</div><div class="l2">${x.n} session${x.n > 1 ? 's' : ''} · ${x.m.total} exercice${x.m.total > 1 ? 's' : ''}${s.teacher ? ' · ' + esc(s.teacher) : ''}${s.coef ? ' · coef ' + s.coef : ''}</div></div></section>
      <div class="small rise" style="margin-top:10px">Le temps passé ne prouve pas la maîtrise : c’est le taux d’exercices réussis sans aide qui compte.</div>
      <section class="card flat rise" style="--i:2">${tree || `<div class="row" style="min-height:72px"><span class="d" style="font-size:15px">Aucun chapitre. Ajoute le premier pour suivre ta progression et planifier les révisions.</span></div>`}</section>
      <div style="display:flex;gap:10px;margin-top:14px"><button class="btn sec" style="flex:1" data-act="addCh">${I.plus} Chapitre</button>${tops.length ? `<button class="btn sec" style="flex:1" data-act="addSec">${I.plus} Section</button>` : ''}</div>
      <button class="btn" style="margin-top:12px" data-act="start">${I.play.replace('width="28" height="28"', 'width="22" height="22"')} Démarrer une session</button>`;
    },
    actions: {
      edit: () => { const s = store.get('subjects', id); if (s) openSubjectSheet({ subject: s }); },
      addCh: () => openChapterSheet({ subjectId: id }),
      addSec: () => openChapterSheet({ subjectId: id, parentId: L.chaptersOf(id).find((c) => !c.parentId)?.id }),
      fold: (el) => { const k = el.dataset.id; collapsed.has(k) ? collapsed.delete(k) : collapsed.add(k); window.dispatchEvent(new Event('studyos:rerender')); },
      cycle: (el) => { const c = store.get('chapters', el.dataset.id); if (!c) return; const i = D.STATUTS.findIndex((t) => t[0] === c.statut); L.setStatut(c, D.STATUTS[(i + 1) % 3][0]); haptic(10); },
      start: async () => { const s = await L.startSession({ subjectId: id, chapterId: null }); haptic(20); navigate(s ? '#/chrono' : '#/home'); },
    },
  };
}

export function chapterScreen(id) {
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now(); const c = store.get('chapters', id);
      if (!c) return `<div class="top"><a href="#/subjects" class="icon-btn" aria-label="Retour">${I.back}</a></div>${emptyState({ icon: I.book, text: 'Ce chapitre n’existe plus.' })}`;
      const s = store.get('subjects', c.subjectId);
      const info = D.chapterInfo(c, store.all('sessions'), store.all('reviews'), store.all('errors'), now);
      const mine = L.doneSessions().filter((x) => x.chapterId === id).sort((a, b) => b.startedAt - a.startedAt);
      const next = store.all('reviews').filter((r) => r.chapterId === id && !r.result).sort((a, b) => a.due - b.due)[0];
      return `<div class="top rise"><a href="#/subject/${c.subjectId}" class="icon-btn" aria-label="Retour">${I.back}</a><div style="flex:1;min-width:0;text-align:center"><div class="small" style="font-size:13px;color:var(--tx2)">${esc(s?.name || '')}</div></div><button class="icon-btn" data-act="edit" aria-label="Modifier le chapitre">${I.edit}</button></div>
      <h1 class="title rise" style="margin-top:8px;font-size:26px">${esc(c.title)}</h1>
      <div class="seg rise" role="group" aria-label="Statut du chapitre">${D.STATUTS.map(([k, l]) => `<button class="${c.statut === k ? 'on' : ''}" data-act="statut" data-k="${k}" aria-pressed="${c.statut === k}">${l}</button>`).join('')}</div>
      <div class="tiles rise" style="--i:1;grid-template-columns:repeat(2,minmax(0,1fr))">
        <div class="tile"><div class="k">Maîtrise mesurée</div><div class="v num">${info.m.enough ? D.pct(info.m.pct) + ' %' : '—'}</div><div class="s">${info.m.enough ? info.m.total + ' exercices' : 'données insuffisantes (' + info.m.total + '/' + D.MIN_EXERCISES + ')'}</div></div>
        <div class="tile"><div class="k">Temps passé</div><div class="v num">${D.fmtDur(info.minutes)}</div><div class="s">${info.sessions} session${info.sessions > 1 ? 's' : ''}</div></div></div>
      <div class="card rise" style="--i:2"><div class="lbl" style="margin:0 0 8px">Comment tu te sens sur ce chapitre ?</div>
        <div class="rate" role="group" aria-label="Ressenti">${[1, 2, 3, 4, 5].map((n) => `<button class="${c.feeling === n ? 'on' : ''}" data-act="feel" data-n="${n}" aria-label="Ressenti ${n} sur 5">${n}</button>`).join('')}</div>
        <div class="small" style="margin-top:10px">${next ? 'Prochaine révision : ' + (D.dayDiff(now, next.due) <= 0 ? 'aujourd’hui' : D.fmtDayShort(next.due)) + ' (J+' + next.step + ')' : 'Aucune révision planifiée. Elles se créent après une session sur ce chapitre.'}</div></div>
      <div style="display:flex;gap:10px;margin-top:14px"><button class="btn sec" style="flex:1" data-act="past">${I.plus} Session passée</button></div>
      <button class="btn" style="margin-top:12px" data-act="start">Démarrer une session ici</button>
      <div class="lbl" style="margin-top:22px">Historique des sessions</div>
      ${mine.length ? `<div class="tl">${mine.map((x) => `<button class="it" style="display:block;width:100%;text-align:left" data-act="editS" data-id="${x.id}"><div style="font-weight:600">${D.fmtDayLong(x.startedAt)} · ${D.fmtDur(D.sessionMin(x, now))}</div><div class="small" style="font-size:13px;color:var(--tx2)">${esc(D.TYPES.find((t) => t[0] === x.type)?.[1] || '')}${D.exTotal(x.ex) ? ' · ' + x.ex.i + ' seul, ' + x.ex.a + ' aidé, ' + x.ex.f + ' raté' : ''}</div>${x.summary ? `<div style="margin-top:4px;font-size:15px;line-height:1.4">${esc(x.summary)}</div>` : ''}</button>`).join('')}</div>` : `<p class="small">Aucune session sur ce chapitre pour l’instant.</p>`}`;
    },
    actions: {
      edit: () => { const c = store.get('chapters', id); if (c) openChapterSheet({ subjectId: c.subjectId, chapter: c }); },
      statut: (el) => { const c = store.get('chapters', id); if (c && c.statut !== el.dataset.k) { L.setStatut(c, el.dataset.k); haptic(10); } },
      feel: (el) => { const c = store.get('chapters', id); const n = Number(el.dataset.n); store.put('chapters', { ...c, feeling: c.feeling === n ? null : n }); haptic(8); },
      past: () => { const c = store.get('chapters', id); openSessionSheet({ session: { subjectId: c.subjectId, chapterId: id, ex: { i: 0, a: 0, f: 0 } }, mode: 'new' }); },
      editS: (el) => { const x = store.get('sessions', el.dataset.id); if (x) openSessionSheet({ session: x, mode: 'edit' }); },
      start: async () => { const c = store.get('chapters', id); const s = await L.startSession({ subjectId: c.subjectId, chapterId: id }); haptic(20); navigate(s ? '#/chrono' : '#/home'); },
    },
  };
}
