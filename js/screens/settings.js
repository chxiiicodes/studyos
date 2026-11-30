import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { $, esc, I, openSheet, toast, download, navigate, haptic, chip } from '../ui.js';
import { PREFS, applyTheme } from '../theme.js';

const pad = (n) => String(n).padStart(2, '0');
const dInput = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fromD = (v) => { const [y, m, d] = String(v).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1).getTime(); };

function openNameSheet() {
  let v = store.getSetting('name', '');
  const ctl = openSheet(`<h2>Ton prénom</h2><input class="field" data-f="n" autofocus maxlength="24" value="${esc(v)}" style="margin-top:16px;font-size:24px;min-height:64px" autocapitalize="words" aria-label="Prénom">`, { footer: `<button class="btn" data-act="ok">${I.check} Enregistrer</button>`, actions: { ok: () => { if (!v.trim()) return; store.setSetting('name', v.trim()); ctl.close(); } } });
  ctl.el.addEventListener('input', (e) => { if (e.target.dataset.f === 'n') v = e.target.value; });
  ctl.el.addEventListener('keydown', (e) => { if (e.key === 'Enter') ctl.el.querySelector('[data-act=ok]').click(); });
}
function openSemesterSheet() {
  const cur = store.get('semesters', store.getSetting('semesterId', null));
  const st = { name: cur?.name || 'Semestre 1', start: cur?.start ?? D.addDays(Date.now(), -30), end: cur?.end ?? D.addDays(Date.now(), 100) };
  const ctl = openSheet(`<h2>Semestre</h2><p class="sub" style="font-size:14px">Sert aux statistiques « Semestre » et à l’en-tête des matières.</p>
    <div class="lbl">Nom</div><input class="field" data-f="name" maxlength="30" value="${esc(st.name)}">
    <div class="opt"><div><div class="lbl">Début</div><input class="field" type="date" data-f="start" value="${dInput(st.start)}"></div><div><div class="lbl">Fin</div><input class="field" type="date" data-f="end" value="${dInput(st.end)}"></div></div>`,
  { footer: `<button class="btn" data-act="ok">${I.check} Enregistrer</button>`, actions: { ok: () => {
    if (!st.name.trim() || st.end <= st.start) { toast('Vérifie le nom et les dates.', { error: true, ms: 2500 }); return; }
    const rec = store.put('semesters', { ...(cur || {}), name: st.name.trim(), start: st.start, end: st.end }); store.setSetting('semesterId', rec.id); ctl.close();
  } } });
  ctl.el.addEventListener('input', (e) => { const f = e.target.dataset.f; if (!f) return; if (f === 'name') st.name = e.target.value; else if (e.target.value) st[f] = fromD(e.target.value); });
}
function openImportConfirm(dump, fileName) {
  const n = dump.data.sessions.length;
  const ctl = openSheet(`<h2>Restaurer cette sauvegarde ?</h2><p class="sub" style="font-size:15px;line-height:1.45">${esc(fileName)} contient ${dump.data.subjects.length} matière${dump.data.subjects.length > 1 ? 's' : ''}, ${dump.data.chapters.length} chapitre${dump.data.chapters.length > 1 ? 's' : ''} et ${n} session${n > 1 ? 's' : ''}.<br><b>Tes données actuelles seront remplacées.</b> Exporte-les d’abord si tu veux pouvoir revenir en arrière.</p>`,
    { footer: `<button class="btn" data-act="go">Remplacer mes données</button>`, actions: { go: async () => {
      try { await store.replaceAll(dump); applyTheme(store.getSetting('theme', 'auto')); ctl.close(); toast('Sauvegarde restaurée', { ms: 3500 }); navigate('#/home'); }
      catch (e) { console.error(e); toast('Restauration impossible, tes données n’ont pas été modifiées.', { error: true, ms: 6000 }); }
    } } });
}
function openResetSheet() {
  const ctl = openSheet(`<h2>Tout effacer ?</h2><p class="sub" style="font-size:15px;line-height:1.45">Matières, sessions, objectifs, devoirs : tout sera supprimé de ce téléphone. Cette action est définitive. Pense à exporter une sauvegarde avant.</p>`, { footer: `<button class="btn danger" style="height:60px" data-act="go">Effacer toutes mes données</button>`, actions: { go: async () => { await store.wipe(); ctl.close(); location.hash = '#/home'; location.reload(); } } });
}

export function settingsScreen() {
  const toggle = (key, on, label, desc) => `<div class="row" style="min-height:64px"><div class="grow"><div class="t">${label}</div><div class="d">${desc}</div></div><button class="toggle" role="switch" aria-checked="${on}" aria-label="${label}" data-act="tg" data-k="${key}"></button></div>`;
  return {
    nav: true, cls: '',
    render() {
      const pref = store.getSetting('theme', 'auto'); const sem = store.get('semesters', store.getSetting('semesterId', null));
      const perm = 'Notification' in window ? Notification.permission : 'unsupported';
      return `<div class="top rise"><a href="#/home" class="icon-btn" aria-label="Retour">${I.back}</a><h1 class="title" style="flex:1;font-size:24px">Réglages</h1><div style="width:48px"></div></div>
      <section class="card flat rise" style="--i:1"><button class="row" data-act="name"><span class="grow"><span class="t" style="display:block">Prénom</span><span class="d" style="display:block">${esc(store.getSetting('name', ''))}</span></span>${I.chev}</button>
        <button class="row" data-act="sem"><span class="grow"><span class="t" style="display:block">Semestre</span><span class="d" style="display:block">${esc(sem ? sem.name + ' · ' + D.fmtDayShort(sem.start) + ' → ' + D.fmtDayShort(sem.end) : 'Non défini')}</span></span>${I.chev}</button></section>
      <div class="lbl" style="margin:20px 0 0">Apparence</div>
      <div class="seg rise" style="--i:2;margin-top:8px" role="group" aria-label="Thème">${PREFS.map(([k, l]) => `<button class="${pref === k ? 'on' : ''}" data-act="theme" data-k="${k}" aria-pressed="${pref === k}">${l}${k === 'aube' ? ' · sombre' : k === 'lumen' ? ' · clair' : ''}</button>`).join('')}</div>
      <p class="small" style="margin-top:8px">Auto suit le thème de ton téléphone.</p>
      <section class="card flat rise" style="--i:3">${toggle('wake', store.getSetting('wake', true), 'Écran allumé pendant le chrono', 'Évite que l’écran s’éteigne pendant une session.')}
        <div class="row" style="border-top:1px solid var(--border)">${''}<div class="grow"><div class="t">Notifications</div><div class="d">${perm === 'denied' ? 'Bloquées dans les réglages du téléphone.' : perm === 'unsupported' ? 'Non disponibles sur cet appareil.' : 'Session en cours et révisions du jour.'}</div></div><button class="toggle" role="switch" aria-checked="${store.getSetting('notifs', true) && perm !== 'denied' && perm !== 'unsupported'}" aria-label="Notifications" data-act="notif"></button></div></section>
      <div class="lbl" style="margin:20px 0 0">Données</div>
      <section class="card flat rise" style="--i:4">
        <button class="row" data-act="history"><span class="grow"><span class="t" style="display:block">Historique des sessions</span><span class="d" style="display:block">Recherche, correction, ajout rétroactif</span></span>${I.chev}</button>
        <button class="row" data-act="csv"><span class="grow"><span class="t" style="display:block">Exporter les sessions (CSV)</span><span class="d" style="display:block">Pour Excel ou Google Sheets</span></span>${I.down2}</button>
        <button class="row" data-act="json"><span class="grow"><span class="t" style="display:block">Sauvegarde complète (JSON)</span><span class="d" style="display:block">À garder : il n’y a pas de cloud</span></span>${I.down2}</button>
        <button class="row" data-act="import"><span class="grow"><span class="t" style="display:block">Restaurer une sauvegarde</span><span class="d" style="display:block">Remplace les données actuelles</span></span>${I.up2}</button>
        <input id="file" type="file" accept="application/json,.json" hidden></section>
      <section class="card flat rise" style="--i:5"><button class="row" data-act="reset"><span class="grow"><span class="t" style="display:block;color:var(--danger-tx)">Tout effacer</span><span class="d" style="display:block">Supprime toutes les données de ce téléphone</span></span></button></section>
      <p class="small" style="margin-top:18px;text-align:center">StudyOS 1.0 · 100 % hors ligne · tes données restent sur ce téléphone<br>Dernière sauvegarde : ${store.getSetting('lastBackup') ? D.fmtDayShort(store.getSetting('lastBackup')) : 'jamais'}</p>`;
    },
    actions: {
      name: openNameSheet, sem: openSemesterSheet, history: () => { location.hash = '#/history'; },
      theme: (el) => { store.setSetting('theme', el.dataset.k); applyTheme(el.dataset.k, true); haptic(10); },
      tg: (el) => { store.setSetting(el.dataset.k, !store.getSetting(el.dataset.k, true)); },
      notif: async () => {
        const on = store.getSetting('notifs', true);
        if (on) { store.setSetting('notifs', false); return; }
        store.setSetting('notifs', true); const ok = await L.ensureNotifPermission();
        if (!ok) toast('Autorise les notifications dans les réglages du téléphone.', { ms: 4000 });
      },
      csv: () => { download('studyos-sessions.csv', D.sessionsCsv(store.all('sessions'), store.all('subjects'), store.all('chapters'), Date.now()), 'text/csv'); store.setSetting('lastBackup', Date.now()); toast('CSV exporté', { ms: 2500 }); },
      json: () => { download('studyos-sauvegarde-' + D.dayKey(Date.now()) + '.json', JSON.stringify(store.exportAll())); store.setSetting('lastBackup', Date.now()); toast('Sauvegarde exportée', { ms: 2500 }); },
      import: () => $('#file').click(),
      reset: openResetSheet,
    },
    setup(root) {
      root.addEventListener('change', async (ev) => {
        const f = ev.target; if (f.id !== 'file') return;
        const file = f.files[0]; f.value = ''; if (!file) return;
        try {
          if (file.size > 50 * 1024 * 1024) throw new Error('trop gros');
          const obj = JSON.parse(await file.text()); const v = D.validateImport(obj, store.FORMAT_VERSION);
          if (!v.ok) { toast(v.error, { error: true, ms: 6000 }); return; }
          openImportConfirm(v.dump, file.name);
        } catch { toast('Ce fichier n’est pas une sauvegarde StudyOS valide.', { error: true, ms: 6000 }); }
      });
    },
  };
}
