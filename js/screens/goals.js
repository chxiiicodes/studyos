import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, ring, subjectColor, emptyState, openSheet, chip, toast, haptic } from '../ui.js';

const METRICS = [['minutes', 'Minutes d’étude'], ['exercises', 'Exercices'], ['chapters', 'Chapitres maîtrisés']];
const STEP = { minutes: 15, exercises: 5, chapters: 1 };
const DEF = { minutes: 120, exercises: 20, chapters: 1 };
const fmtVal = (m, v) => (m === 'minutes' ? D.fmtDur(v) : String(v));

export function openGoalSheet({ goal }) {
  const st = { period: goal?.period || 'day', metric: goal?.metric || 'minutes', target: goal?.target || DEF.minutes, subjectId: goal?.subjectId || null, recurring: goal ? !!goal.recurring : true };
  const html = () => `<h2>${goal ? 'Modifier l’objectif' : 'Nouvel objectif'}</h2>
    <div class="lbl">Période</div><div class="seg" style="margin-top:0"><button class="${st.period === 'day' ? 'on' : ''}" data-act="per" data-k="day">Jour</button><button class="${st.period === 'week' ? 'on' : ''}" data-act="per" data-k="week">Semaine</button></div>
    <div class="lbl">Ce que tu mesures</div><div class="chips">${METRICS.map(([k, l]) => chip(l, st.metric === k, `data-act="met" data-k="${k}"`)).join('')}</div>
    <div class="lbl">Cible</div><div class="step" style="min-height:64px"><button data-act="tg" data-d="-1" aria-label="Diminuer">${I.minus}</button><div class="val" style="flex:1;font-size:30px">${fmtVal(st.metric, st.target)}</div><button class="plus" data-act="tg" data-d="1" aria-label="Augmenter">${I.plus}</button></div>
    <div class="lbl">Matière (optionnel)</div><div class="chips scroll">${chip('Toutes', !st.subjectId, 'data-act="sj" data-id=""')}${L.subjects().map((s) => chip(s.name, st.subjectId === s.id, `data-act="sj" data-id="${s.id}"`, subjectColor(s.color ?? 0))).join('')}</div>
    <div class="lbl">Répétition</div><div class="seg" style="margin-top:0"><button class="${st.recurring ? 'on' : ''}" data-act="rec" data-k="1">Chaque ${st.period === 'day' ? 'jour' : 'semaine'}</button><button class="${!st.recurring ? 'on' : ''}" data-act="rec" data-k="0">Une fois</button></div>
    ${goal ? `<div style="margin-top:12px"><button class="link" data-act="del" style="color:var(--danger-tx)">Supprimer cet objectif</button></div>` : ''}`;
  const redraw = () => { const sc = ctl.body.scrollTop; ctl.setHTML(html()); ctl.body.scrollTop = sc; };
  const ctl = openSheet(html(), { footer: `<button class="btn" data-act="save">${I.check} Enregistrer</button>`, actions: {
    per: (el) => { st.period = el.dataset.k; redraw(); },
    met: (el) => { st.metric = el.dataset.k; st.target = DEF[st.metric]; redraw(); },
    tg: (el) => { st.target = Math.max(STEP[st.metric], Math.min(9999, st.target + Number(el.dataset.d) * STEP[st.metric])); haptic(6); redraw(); },
    sj: (el) => { st.subjectId = el.dataset.id || null; redraw(); },
    rec: (el) => { st.recurring = el.dataset.k === '1'; redraw(); },
    del: () => { ctl.close(); const { restore } = store.cascade('goal', goal.id); toast('Objectif supprimé', { undo: restore }); },
    save: () => { haptic(15); store.put('goals', { ...(goal || { status: 'active', periodStart: Date.now() }), ...st }); ctl.close(); } } });
}

function openMissedSheet(g) {
  const pr = D.goalProgress(g, L.doneSessions(), store.all('chapters'), Date.now());
  const REASONS = ['Pas assez de temps', 'Fatigue', 'Imprévu', 'Objectif trop ambitieux', 'Autre'];
  let reason = '';
  const html = () => `<h2>Objectif non atteint</h2><p class="sub" style="font-size:15px">${fmtVal(g.metric, pr.value)} sur ${fmtVal(g.metric, pr.target)}. Que veux-tu faire ?</p>
    <div class="lbl">Motif (optionnel)</div><div class="chips">${REASONS.map((r) => chip(r, reason === r, `data-act="rs" data-r="${esc(r)}"`)).join('')}</div>
    <div style="display:flex;flex-direction:column;gap:10px;margin-top:20px"><button class="btn sec" data-act="postpone">Reporter à ${g.period === 'day' ? 'aujourd’hui' : 'cette semaine'}</button><button class="btn sec" data-act="modify">Modifier la cible</button><button class="btn danger" data-act="abandon">Abandonner</button></div>`;
  const ctl = openSheet(html(), { actions: {
    rs: (el) => { reason = reason === el.dataset.r ? '' : el.dataset.r; ctl.setHTML(html()); },
    postpone: () => { store.put('goals', { ...g, periodStart: Date.now(), postponed: (g.postponed | 0) + 1, reason }); ctl.close(); toast('Objectif reporté', { ms: 2500 }); },
    modify: () => { ctl.close(); setTimeout(() => openGoalSheet({ goal: { ...g, periodStart: Date.now() } }), 260); },
    abandon: () => { store.put('goals', { ...g, status: 'abandoned', reason, abandonedAt: Date.now() }); ctl.close(); toast('Objectif abandonné', { ms: 2500 }); },
  } });
}

export function goalsScreen() {
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now(); const sessions = L.doneSessions(); const chapters = store.all('chapters'); const subs = new Map(L.subjects().map((s) => [s.id, s]));
      const items = store.all('goals').filter((g) => g.status !== 'abandoned').map((g) => ({ g, p: D.goalProgress(g, sessions, chapters, now) }));
      const missed = items.filter((x) => x.p.state === 'missed'); const current = items.filter((x) => x.p.state !== 'missed' && now >= x.p.from && now < x.p.to).sort((a, b) => (a.g.period === 'day' ? 0 : 1) - (b.g.period === 'day' ? 0 : 1));
      const card = ({ g, p }, i) => `<button class="card rise" style="--i:${Math.min(i, 8)};width:100%;text-align:left;display:flex;align-items:center;gap:14px" data-act="${p.state === 'missed' ? 'missed' : 'edit'}" data-id="${g.id}">
        ${ring({ size: 64, stroke: 8, pct: p.ratio, animate: false, label: D.pct(p.ratio) + ' %', mid: `<span class="ring-pct" style="font-size:15px">${D.pct(p.ratio)}%</span>` })}
        <div style="flex:1;min-width:0"><div style="font-weight:600">${fmtVal(g.metric, p.target)}${g.metric === 'minutes' ? '' : ' ' + (g.metric === 'exercises' ? 'exercices' : 'chapitre' + (p.target > 1 ? 's' : ''))} ${g.period === 'day' ? 'par jour' : 'par semaine'}</div>
        <div class="small" style="font-size:13px;color:var(--tx2)">${fmtVal(g.metric, p.value)} faits${g.subjectId ? ' · ' + esc(subs.get(g.subjectId)?.name || '') : ''}${g.recurring ? '' : ' · une fois'}</div></div>
        ${p.state === 'done' ? '<span class="pill ok">Atteint</span>' : p.state === 'missed' ? '<span class="pill bad">Raté</span>' : ''}</button>`;
      const day = current.find((x) => x.g.period === 'day' && x.g.metric === 'minutes'); const wk = current.find((x) => x.g.period === 'week' && x.g.metric === 'minutes');
      return `<div class="top rise"><div><h1 class="title">Objectifs</h1><div class="sub">Suivi automatique depuis tes sessions</div></div><button class="icon-btn solid" data-act="add" aria-label="Nouvel objectif">${I.plus}</button></div>
      ${day || wk ? `<section class="hero rise" style="--i:1;justify-content:space-around;gap:10px">${[['Aujourd’hui', day], ['Semaine', wk]].map(([l, x]) => `<div style="text-align:center;position:relative">${x ? ring({ size: 108, stroke: 12, pct: x.p.ratio, label: l, mid: `<div class="ring-pct" style="font-size:22px">${D.pct(x.p.ratio)}%</div>` }) : ring({ size: 108, stroke: 12, pct: 0, label: l, mid: '<div class="ring-pct" style="font-size:22px">—</div>' })}<div style="margin-top:8px;font-size:13px;color:var(--hero-fg2)">${l}</div><div style="font-weight:600">${x ? D.fmtDur(x.p.value) + ' / ' + D.fmtDur(x.p.target) : 'pas d’objectif'}</div></div>`).join('')}</section>` : ''}
      ${missed.length ? `<div class="lbl" style="margin-top:20px">À traiter</div>${missed.map(card).join('')}` : ''}
      ${current.length ? `<div class="lbl" style="margin-top:20px">En cours</div>${current.map(card).join('')}` : ''}
      ${!items.length ? `<div class="card">${emptyState({ icon: I.target, text: 'Fixe-toi un objectif simple, par exemple 2 h d’étude par jour.', action: 'add', label: 'Créer un objectif' })}</div>` : ''}`;
    },
    actions: {
      add: () => openGoalSheet({}),
      edit: (el) => { const g = store.get('goals', el.dataset.id); if (g) openGoalSheet({ goal: g }); },
      missed: (el) => { const g = store.get('goals', el.dataset.id); if (g) openMissedSheet(g); },
    },
  };
}
