import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, subjectColor, emptyState } from '../ui.js';

let range = '7';
export function statsScreen() {
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now(); const sessions = L.doneSessions(); const chapters = store.all('chapters'); const reviews = store.all('reviews'); const errors = store.all('errors');
      const subs = L.subjects(); const sj = new Map(subs.map((s) => [s.id, s]));
      const sem = store.get('semesters', store.getSetting('semesterId', null));
      const [from, to, pFrom, pTo] = D.rangeBounds(now, range, sem?.start);
      const cur = D.sumMinutes(sessions, from, to, now), prev = D.sumMinutes(sessions, pFrom, pTo, now);
      const buckets = D.dailyBuckets(sessions, now, range, sem?.start); const max = Math.max(60, ...buckets.map((b) => b.min));
      const sentence = D.compareSentence(cur, prev);
      const heat = D.heatmap(sessions, now); const st = D.streak(sessions, now);
      const watch = D.watchList(chapters, sessions, reviews, errors, now).slice(0, 5);
      const gap = D.timeMasteryGap(chapters, sessions, reviews, errors, now).slice(0, 3);
      const pv = D.plannedVsDone(store.all('goals'), sessions, now, 6);
      const sv = D.scoreVsTime(subs, store.all('assessments'), sessions, now);
      const dist = D.errorDistribution(errors).filter((x) => x.n);
      const hasData = sessions.length > 0;
      const seg = `<div class="seg" role="group" aria-label="Période">${[['7', '7 jours'], ['30', '30 jours'], ['semester', 'Semestre']].map(([k, l]) => `<button class="${range === k ? 'on' : ''}" data-act="range" data-k="${k}" aria-pressed="${range === k}">${l}</button>`).join('')}</div>`;
      if (!hasData) return `<div class="top rise"><h1 class="title">Statistiques</h1></div>${seg}<div class="card">${emptyState({ icon: I.chart, text: 'Les statistiques apparaîtront après ta première session. Aucune conclusion n’est affichée sans assez de données.' })}</div>`;
      const wmax = Math.max(60, ...pv.map((w) => Math.max(w.done, w.planned || 0)));
      return `<div class="top rise"><h1 class="title">Statistiques</h1></div>${seg}
      <section class="card rise" style="--i:1"><div style="display:flex;align-items:baseline;justify-content:space-between"><span style="font-size:14px;color:var(--tx2)">Temps d’étude</span><span class="head num" style="font-size:22px">${D.fmtDur(cur)}</span></div>
        <div class="bars" role="img" aria-label="Minutes étudiées par ${range === 'semester' ? 'semaine' : 'jour'}">${buckets.map((b) => `<div class="b"><i class="${b.min ? '' : 'z'}" style="height:${b.min ? Math.max(4, (b.min / max) * 100) : 4}%" title="${D.fmtDur(b.min)}"></i><em>${esc(b.label)}</em></div>`).join('')}</div>
        <p class="read">${sentence ? esc(sentence) : 'Pas assez de données sur la période précédente pour comparer.'}</p></section>
      <section class="card rise" style="--i:2"><div style="display:flex;align-items:baseline;justify-content:space-between"><span style="font-size:14px;color:var(--tx2)">Régularité · 12 semaines</span><span class="small">Meilleure série : ${st.best} j</span></div>
        <div class="heat" role="img" aria-label="Carte de chaleur des jours étudiés">${heat.map((c) => `<i style="background:var(--heat${c.level});${c.future ? 'opacity:.35' : ''}" title="${D.fmtDayShort(c.from)} : ${D.fmtDur(c.min)}"></i>`).join('')}</div>
        <p class="read">${heat.filter((c) => c.level > 0).length} jour${heat.filter((c) => c.level > 0).length > 1 ? 's' : ''} étudié${heat.filter((c) => c.level > 0).length > 1 ? 's' : ''} sur les 12 dernières semaines.</p></section>
      <section class="card flat rise" style="--i:3"><div style="padding:12px 0 6px;font-size:14px;color:var(--tx2)">Chapitres à surveiller · maîtrise mesurée</div>
        ${watch.length ? watch.map((w) => `<a class="row" href="#/chapter/${w.chapter.id}"><span class="dot" style="background:${subjectColor(sj.get(w.chapter.subjectId)?.color ?? 0)}"></span><div class="grow"><div class="t" style="font-size:15px">${esc(w.chapter.title)}</div><div class="d" style="font-size:12px">${esc(sj.get(w.chapter.subjectId)?.name || '')} · ${w.info.m.total} exos · ${D.fmtDur(w.info.minutes)} passées${w.age !== null && w.reasons.includes('révision ancienne') ? ' · dernière activité il y a ' + w.age + ' j' : ''}</div><div class="d" style="font-size:12px;color:var(--warning-tx)">${esc(w.reasons.join(' · '))}</div></div><div class="head num" style="font-size:18px;color:${w.info.m.enough ? 'var(--warning-tx)' : 'var(--tx3)'}">${w.info.m.enough ? D.pct(w.info.m.pct) + ' %' : '—'}</div></a>`).join('') : `<div class="row" style="min-height:64px"><span class="d" style="font-size:14px">Aucun chapitre à surveiller pour l’instant. Il faut au moins ${D.MIN_EXERCISES} exercices sur un chapitre pour mesurer sa maîtrise.</span></div>`}</section>
      ${gap.length ? `<section class="card rise" style="--i:4"><div style="font-size:14px;color:var(--tx2)">Beaucoup d’heures, peu d’autonomie</div>${gap.map((g) => `<div class="hbar"><span class="n">${esc(g.chapter.title)}</span><span class="tr"><i style="width:${Math.round(g.info.m.pct * 100)}%"></i></span><span class="v">${D.pct(g.info.m.pct)} %</span></div>`).join('')}<p class="read">Ces chapitres t’ont pris plus de 3 h mais tu réussis moins d’un exercice sur deux sans aide : change de méthode (refaire des exercices seul) plutôt que de passer plus de temps.</p></section>` : ''}
      <section class="card rise" style="--i:5"><div style="font-size:14px;color:var(--tx2)">Prévu vs réalisé · par semaine</div>
        <div class="bars" role="img" aria-label="Minutes prévues et réalisées par semaine">${pv.map((w, i) => `<div class="b" style="flex-direction:column"><div style="display:flex;align-items:flex-end;gap:3px;height:100%;width:100%"><i style="flex:1;border-radius:6px 6px 3px 3px;height:${w.planned ? Math.max(4, (w.planned / wmax) * 100) : 0}%;background:var(--bar-dim);display:${w.planned ? 'block' : 'none'}"></i><i style="flex:1;border-radius:6px 6px 3px 3px;height:${w.done ? Math.max(4, (w.done / wmax) * 100) : 4}%;background:${w.done ? 'var(--bar)' : 'var(--bar-dim)'}"></i></div><em>${i === pv.length - 1 ? 'Cette' : 'S-' + (pv.length - 1 - i)}</em></div>`).join('')}</div>
        <p class="read">${pv.some((w) => w.planned) ? 'Barre claire = prévu, barre pleine = réalisé.' : 'Définis un objectif de minutes dans l’onglet Objectifs pour comparer le prévu au réalisé.'}</p></section>
      <section class="card rise" style="--i:6"><div style="font-size:14px;color:var(--tx2)">Notes vs temps par matière</div>
        ${sv.length ? sv.map((x) => `<div class="hbar"><span class="n" style="width:110px">${esc(x.subject.name)}</span><span class="tr"><i style="width:${x.avg === null ? 0 : D.pct(x.avg)}%;background:${subjectColor(x.subject.color ?? 0)}"></i></span><span class="v" style="width:84px;font-size:13px">${x.avg === null ? 'pas de note' : D.pct(x.avg) + ' %'}<br><span class="small">${D.fmtDur(x.minutes)}</span></span></div>`).join('') : '<p class="read">Ajoute des notes dans l’onglet Devoirs pour les comparer au temps passé.</p>'}
        ${sv.filter((x) => x.n > 0).length >= 3 ? '' : '<p class="read">Il faut au moins 3 matières avec des notes pour tirer une tendance. Les chiffres ci-dessus restent indicatifs.</p>'}</section>
      <section class="card rise" style="--i:7"><div style="font-size:14px;color:var(--tx2)">Types d’erreurs en devoir</div>
        ${dist.length ? dist.map((x) => `<div class="hbar"><span class="n">${esc(x.label)}</span><span class="tr"><i style="width:${D.pct(x.share)}%"></i></span><span class="v">${x.n}</span></div>`).join('') + (errors.length >= 5 ? `<p class="read">Ton type d’erreur le plus fréquent : ${esc(dist[0].label.toLowerCase())}.</p>` : '<p class="read">Moins de 5 erreurs enregistrées : pas encore de tendance.</p>') : '<p class="read">Aucune erreur enregistrée. Analyse un devoir pour alimenter ce graphique.</p>'}</section>`;
    },
    actions: { range: (el) => { range = el.dataset.k; window.dispatchEvent(new Event('studyos:rerender')); } },
  };
}
