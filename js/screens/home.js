import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, ring, subjectColor, emptyState } from '../ui.js';
import { openSubjectSheet } from './subjects.js';
import { openAssessmentSheet } from './assessments.js';

export function homeScreen() {
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now();
      const name = store.getSetting('name', '');
      const sessions = L.doneSessions(); const subs = L.subjects(); const chapters = store.all('chapters');
      const sj = new Map(subs.map((s) => [s.id, s])); const ch = new Map(chapters.map((c) => [c.id, c]));
      const today = D.startOfDay(now), tomorrow = D.addDays(today, 1), wk = D.startOfWeek(now), wkEnd = D.addDays(wk, 7);
      const minToday = D.sumMinutes(sessions, today, tomorrow, now);
      const minWeek = D.sumMinutes(sessions, wk, wkEnd, now);
      const goals = store.all('goals').filter((g) => g.status !== 'abandoned');
      const gp = (g) => D.goalProgress(g, sessions, chapters, now);
      const dayGoal = goals.find((g) => g.period === 'day' && g.metric === 'minutes' && !g.subjectId && gp(g).state !== 'missed' && D.goalPeriod(g, now)[0] === today);
      const weekGoal = goals.find((g) => g.period === 'week' && g.metric === 'minutes' && !g.subjectId && D.goalPeriod(g, now)[0] === wk);
      const st = D.streak(sessions, now);
      const monthStart = new Date(now); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
      const monthCount = sessions.filter((s) => s.startedAt >= monthStart.getTime()).length;
      const m = D.mastery(sessions, 40);
      const due = D.dueReviews(store.all('reviews'), now);
      const upcoming = store.all('assessments').filter((a) => !Number.isFinite(a.score) && a.date >= today).sort((a, b) => a.date - b.date)[0];
      const recent = sessions.slice().sort((a, b) => b.startedAt - a.startedAt).slice(0, 3);
      const cur = L.current();

      if (!subs.length) {
        return `${header(name, now)}
        <div class="card rise" style="--i:1;margin-top:24px">${emptyState({ icon: I.book, text: 'Commence par créer ta première matière. Ensuite, un seul tap suffit pour lancer une session.', action: 'addSubject', label: 'Créer une matière' })}</div>`;
      }
      const ratio = dayGoal ? D.clamp01(minToday / dayGoal.target) : 0;
      return `${header(name, now)}
      ${cur ? `<a href="#/chrono" class="card rise" style="--i:0;display:flex;align-items:center;gap:12px;background:var(--primary-grad);color:var(--on-primary);border:0"><span class="dot" style="background:currentColor"></span><b style="flex:1">${cur.status === 'draft' ? 'Session à enregistrer' : 'Session en cours'}</b><span>${I.chev}</span></a>` : ''}
      <section class="hero rise" style="--i:1" aria-label="Aujourd’hui">
        ${ring({ size: 132, stroke: 14, pct: ratio, label: dayGoal ? D.pct(ratio) + ' % de l’objectif du jour' : 'Pas d’objectif du jour', mid: dayGoal ? `<div class="ring-pct" style="font-size:28px">${D.pct(ratio)}%</div><div style="font-size:12px;color:var(--hero-fg2)">du jour</div>` : `<div class="ring-pct" style="font-size:22px">—</div>` })}
        <div style="flex:1;min-width:0;position:relative">
          <div class="l1">Étudié aujourd’hui</div><div class="big num">${D.fmtDur(minToday)}</div>
          <div class="l2">${dayGoal ? 'objectif : ' + D.fmtDur(dayGoal.target) : '<a href="#/goals" style="text-decoration:underline">Définir un objectif</a>'}</div>
          <div class="streak"><span class="pill"><span class="dot" style="background:currentColor;box-shadow:none"></span>${st.current > 0 ? 'Série de ' + st.current + (st.current > 1 ? ' jours' : ' jour') : 'Pas de série en cours'}</span></div>
        </div></section>
      <div class="tiles rise" style="--i:2">
        <div class="tile"><div class="k">Cette semaine</div><div class="v num">${D.fmtDur(minWeek)}</div><div class="s">${weekGoal ? 'sur ' + D.fmtDur(weekGoal.target) : 'pas d’objectif'}</div></div>
        <div class="tile"><div class="k">Sessions</div><div class="v num">${monthCount}</div><div class="s">ce mois-ci</div></div>
        <div class="tile"><div class="k">Autonomie</div><div class="v num" style="color:${m.enough ? 'var(--success-tx)' : 'var(--tx3)'}">${m.enough ? D.pct(m.pct) + ' %' : '—'}</div><div class="s">${m.enough ? 'exos sans aide' : 'données insuffisantes'}</div></div>
      </div>
      <section class="card flat rise" style="--i:3" aria-label="À réviser aujourd’hui">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0 4px"><b style="font-size:15px">À réviser aujourd’hui</b><span class="badge">${due.length}</span></div>
        ${due.length ? due.slice(0, 3).map((r) => { const c = ch.get(r.chapterId); return `<a class="row" href="#/reviews"><span class="dot" style="background:${subjectColor(L.subjectIndex(c?.subjectId))}"></span><span class="grow"><span class="t" style="display:block">${esc(c?.title || 'Chapitre')}</span><span class="d" style="display:block">${esc(sj.get(c?.subjectId)?.name || '')} · révision J+${r.step}</span></span>${I.chev}</a>`; }).join('') + (due.length > 3 ? `<a class="row" href="#/reviews" style="min-height:48px"><span class="grow link">Voir les ${due.length} révisions</span></a>` : '')
          : `<div class="row" style="min-height:64px"><span class="d" style="font-size:15px">Rien à réviser aujourd’hui. Les révisions sont planifiées après chaque session sur un chapitre.</span></div>`}
      </section>
      <section class="card rise" style="--i:4;display:flex;align-items:center;gap:14px;padding:14px 18px" aria-label="Prochaine échéance">
        <div style="width:44px;height:44px;border-radius:14px;background:color-mix(in srgb,var(--accent) 22%,transparent);color:${'var(--tx)'};display:flex;align-items:center;justify-content:center;flex:none">${I.cal}</div>
        <div style="flex:1;min-width:0">${upcoming ? (() => { const dd = D.dayDiff(now, upcoming.date); return `<div style="font-weight:600">${esc(upcoming.title || 'Devoir')} · ${esc(sj.get(upcoming.subjectId)?.name || '')}</div><div class="small" style="font-size:13px;color:var(--tx2)">${dd === 0 ? 'Aujourd’hui' : dd === 1 ? 'Demain' : 'Dans ' + dd + ' jours'}${upcoming.chapterIds?.length ? ' · ' + upcoming.chapterIds.length + ' chapitre' + (upcoming.chapterIds.length > 1 ? 's' : '') : ''}</div>`; })() : `<div style="font-weight:600">Aucune échéance</div><div style="font-size:13px;color:var(--tx2)">Ajoute un partiel ou un devoir à venir.</div>`}</div>
        <button class="btn sm sec" style="height:44px;padding:0 16px;font-size:14px" data-act="${upcoming ? 'openAss' : 'addAss'}" data-id="${upcoming?.id || ''}">${upcoming ? 'Voir' : 'Ajouter'}</button>
      </section>
      ${recent.length ? `<section class="card flat rise" style="--i:5"><div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0 4px"><b style="font-size:15px">Dernières sessions</b><a class="link" href="#/history" style="font-size:14px">Tout voir</a></div>
        ${recent.map((s) => `<a class="row" href="#/history"><span class="dot" style="background:${subjectColor(L.subjectIndex(s.subjectId))}"></span><span class="grow"><span class="t" style="display:block">${esc(sj.get(s.subjectId)?.name || '')}${ch.get(s.chapterId) ? ' · ' + esc(ch.get(s.chapterId).title) : ''}</span><span class="d" style="display:block">${D.fmtDayShort(s.startedAt)} · ${D.fmtDur(D.sessionMin(s, now))}</span></span></a>`).join('')}</section>` : ''}`;
    },
    actions: {
      addSubject: () => openSubjectSheet({}),
      addAss: () => openAssessmentSheet({ upcoming: true }),
      openAss: (el) => { location.hash = '#/assessment/' + el.dataset.id; },
    },
  };
}
function header(name, now) {
  return `<header class="top rise"><div><div style="font-size:14px;color:var(--tx2);font-weight:500">${D.fmtDayLong(now)}</div><h1 class="title" style="font-size:28px;margin-top:2px">${D.greeting(now)}${name ? ', ' + esc(name) : ''}</h1></div>
  <a href="#/settings" class="icon-btn" aria-label="Réglages">${I.gear}</a></header>`;
}
