// Logique applicative : actions qui touchent au stockage (le calcul pur reste dans domain.js).
import * as store from './db.js';
import * as D from './domain.js';
import { toast } from './ui.js';

export const subjects = () => store.all('subjects').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt);
export const chaptersOf = (sid) => store.all('chapters').filter((c) => c.subjectId === sid).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt);
export const domainOf = (s) => s.domain || 'Études';
/** Domaines proposés (Études, Trading, Langues, Sport, Autre) ; usedOnly = seulement ceux qui ont des sujets. */
export function domains(usedOnly = false) {
  const used = [...new Set(subjects().map(domainOf))];
  return usedOnly ? used : [...new Set(['Études', 'Trading', 'Langues', 'Sport', ...used])];
}
export const doneSessions = () => store.all('sessions').filter(D.isDone);
export const current = () => store.all('sessions').find((s) => s.status === 'running' || s.status === 'draft') || null;
export const subjectIndex = (id) => Math.max(0, subjects().findIndex((s) => s.id === id));

export function defaults() {
  const subs = subjects();
  let sid = store.getSetting('lastSubjectId');
  if (!store.get('subjects', sid)) sid = subs[0]?.id || null;
  let cid = store.getSetting('lastChapterId');
  const ch = store.get('chapters', cid);
  if (!ch || ch.subjectId !== sid) cid = null;
  return { subjectId: sid, chapterId: cid, type: store.getSetting('lastType', 'exercices') };
}

export async function startSession({ subjectId, chapterId, type } = {}) {
  const open = current();
  if (open) return open; // une seule session ouverte à la fois
  const d = defaults();
  const sid = subjectId ?? d.subjectId;
  if (!sid) return null;
  const s = store.put('sessions', {
    subjectId: sid, chapterId: subjectId ? (chapterId ?? null) : (chapterId ?? d.chapterId),
    type: type || d.type, startedAt: Date.now(), endedAt: null, status: 'running',
    ex: { i: 0, a: 0, f: 0 }, summary: '',
  });
  notifyStart(s); // sans attendre : jamais bloquant, et la demande de permission reste dans le geste de l'utilisateur
  return s;
}

export function stopSession(s) {
  const rec = store.put('sessions', { ...store.get('sessions', s.id), endedAt: Date.now(), status: 'draft' });
  closeNotif();
  return rec;
}

/** Enregistre une session terminée : crée les révisions J+1/3/7/14/30 si besoin. */
export function saveSession(s, { isNew }) {
  const now = Date.now();
  const entries = [];
  const rec = { ...s, status: 'done', ex: { i: s.ex.i | 0, a: s.ex.a | 0, f: s.ex.f | 0 } };
  if (!Number.isFinite(rec.endedAt) || rec.endedAt < rec.startedAt) rec.endedAt = rec.startedAt;
  entries.push(['sessions', rec]);
  const ch = rec.chapterId ? store.get('chapters', rec.chapterId) : null;
  if (ch && isNew) {
    if (D.shouldPlan(store.all('reviews'), ch.id)) D.planReviews(ch.id, rec.startedAt).forEach((r) => entries.push(['reviews', r]));
    if (ch.statut === 'nonCommence') entries.push(['chapters', { ...ch, statut: 'enCours', statutAt: now }]);
  }
  store.putMany(entries);
  store.setSetting('lastSubjectId', rec.subjectId);
  store.setSetting('lastChapterId', rec.chapterId || null);
  store.setSetting('lastType', rec.type);
  return rec;
}

export function removeWithUndo(kind, id, label) {
  const { restore } = store.cascade(kind, id);
  toast(label, { undo: () => restore() });
}

export function setStatut(chapter, statut) {
  const now = Date.now();
  store.put('chapters', { ...chapter, statut, statutAt: statut === 'maitrise' ? now : chapter.statutAt ?? null });
}

/** Devoir en dessous de l'objectif : planifie une révision demain pour chaque chapitre lié (sans doublon). Renvoie le nombre planifié. */
export function planMissReviews(a) {
  if (!D.isMiss(a) || !a.chapterIds?.length) return 0;
  const tomorrow = D.startOfDay(D.addDays(Date.now(), 1));
  const reviews = store.all('reviews');
  const entries = [];
  for (const id of a.chapterIds) {
    if (!store.get('chapters', id)) continue;
    if (reviews.some((r) => r.chapterId === id && !r.result && r.due <= tomorrow)) continue;
    entries.push(['reviews', { chapterId: id, step: 1, due: tomorrow, result: null, doneAt: null }]);
  }
  if (entries.length) store.putMany(entries);
  return entries.length;
}

// ---------- Notifications (optionnelles) ----------
async function reg() { try { return await navigator.serviceWorker?.getRegistration(); } catch { return null; } }
export async function ensureNotifPermission() {
  if (!('Notification' in window) || !store.getSetting('notifs', true)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try { return (await Notification.requestPermission()) === 'granted'; } catch { return false; }
}
export async function notifyStart(s) {
  try {
    if (!(await ensureNotifPermission())) return;
    const r = await reg(); if (!r) return;
    const sj = store.get('subjects', s.subjectId);
    await r.showNotification('Session en cours', {
      body: (sj ? sj.name + ' · ' : '') + 'début à ' + D.fmtHour(s.startedAt), tag: 'chrono', renotify: false, silent: true,
      requireInteraction: true, timestamp: s.startedAt, showTimestamp: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      actions: [{ action: 'finish', title: 'Terminer' }], data: { url: '#/chrono' },
    });
  } catch { /* la notification est un confort, jamais bloquante */ }
}
export async function closeNotif() {
  try { const r = await reg(); const l = await r?.getNotifications({ tag: 'chrono' }); l?.forEach((n) => n.close()); } catch { /* ignore */ }
}
export async function dailyReviewNotice() {
  try {
    if (!store.getSetting('notifs', true) || !('Notification' in window) || Notification.permission !== 'granted') return;
    const today = D.dayKey(Date.now());
    if (store.getSetting('lastReviewNotif') === today) return;
    const n = D.dueReviews(store.all('reviews'), Date.now()).length;
    if (!n) return;
    const r = await reg(); if (!r) return;
    await r.showNotification('Révisions du jour', { body: n + (n > 1 ? ' révisions' : ' révision') + ' à faire aujourd’hui.', tag: 'reviews', icon: 'icons/icon-192.png', data: { url: '#/reviews' } });
    store.setSetting('lastReviewNotif', today);
  } catch { /* ignore */ }
}
