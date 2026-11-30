import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, subjectColor, emptyState, haptic, toast } from '../ui.js';

export function reviewsScreen() {
  let doneCount = 0; let total = null;
  return {
    nav: false, cls: 'nonav',
    render() {
      const now = Date.now(); const due = D.dueReviews(store.all('reviews'), now);
      if (total === null) total = due.length;
      const r = due[0];
      const back = `<div class="top rise"><a href="#/home" class="icon-btn" aria-label="Retour">${I.back}</a><div style="flex:1;text-align:center" class="small">${r ? 'Révision ' + (doneCount + 1) + ' sur ' + Math.max(total, doneCount + due.length) : 'Révisions'}</div><div style="width:48px"></div></div>`;
      if (!r) return `${back}<div class="card" style="margin-top:40px">${emptyState({ icon: I.check, text: doneCount ? 'Tout est révisé pour aujourd’hui. Bien joué.' : 'Rien à réviser aujourd’hui.' })}<div style="text-align:center"><a class="btn sm" style="display:inline-flex" href="#/home">Retour à l’accueil</a></div></div>`;
      const c = store.get('chapters', r.chapterId); const sj = store.get('subjects', c?.subjectId);
      const last = L.doneSessions().filter((s) => s.chapterId === r.chapterId && s.summary).sort((a, b) => b.startedAt - a.startedAt)[0];
      const late = D.dayDiff(r.due, now);
      return `${back}<section class="fcard rise" style="--i:1"><div style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:${subjectColor(sj?.color ?? 0)}"></span><span class="small" style="font-size:14px;color:var(--tx2)">${esc(sj?.name || '')}</span><span class="pill mute" style="margin-left:auto">J+${r.step}</span></div>
        <h1 class="title" style="font-size:30px;margin-top:6px">${esc(c?.title || 'Chapitre')}</h1>
        ${late > 0 ? `<div class="small" style="font-size:14px">En retard de ${late} jour${late > 1 ? 's' : ''}</div>` : ''}
        ${last ? `<div style="margin-top:10px;padding:12px 14px;border-radius:16px;background:var(--raised);font-size:14px;line-height:1.45;color:var(--tx2)"><b style="color:var(--tx);display:block;margin-bottom:2px">Ta dernière note sur ce chapitre</b>${esc(last.summary)}</div>` : ''}
        <p class="small" style="margin-top:12px;font-size:14px;color:var(--tx2)">Essaie de te rappeler l’essentiel sans regarder ton cours, puis réponds honnêtement.</p></section>
      <div class="fixed-bottom"><button class="pbtn no" data-act="res" data-k="oublie">Oublié</button><button class="pbtn mid" data-act="res" data-k="hesitant">Hésitant</button><button class="pbtn ok" data-act="res" data-k="acquis">Acquis</button></div>`;
    },
    actions: {
      res: (el) => {
        const now = Date.now(); const r = D.dueReviews(store.all('reviews'), now)[0]; if (!r) return;
        const out = D.applyReview(r, el.dataset.k, store.all('reviews'), now); haptic(20);
        store.putMany([['reviews', out.update], ...out.add.map((x) => ['reviews', x])]);
        if (out.removeIds.length) store.delMany(out.removeIds.map((id) => ['reviews', id]));
        const c = store.get('chapters', r.chapterId);
        if (c && el.dataset.k === 'oublie' && c.statut === 'maitrise') L.setStatut(c, 'enCours');
        if (c && out.finishedCycle && c.statut !== 'maitrise') { L.setStatut(c, 'maitrise'); toast('Cycle terminé : chapitre maîtrisé', { ms: 3500 }); }
        doneCount++;
      },
    },
  };
}
