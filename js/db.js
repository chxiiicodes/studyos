// Stockage local : IndexedDB en écriture immédiate, cache mémoire pour des lectures instantanées.
export const COLLECTIONS = ['semesters', 'subjects', 'chapters', 'sessions', 'goals', 'reviews', 'assessments', 'errors'];
export const DB_NAME = 'studyos';
export const DB_VERSION = 1;
export const FORMAT_VERSION = 1;

export const uid = () =>
  (globalThis.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

const mem = {};            // collection -> Map(id -> obj)
const cache = {};          // collection -> Array (invalidé à l'écriture)
let settings = {};
let db = null;
let listeners = new Set();
let notifyQueued = false;
let pending = Promise.resolve();
let onError = () => {};

export const setErrorHandler = (fn) => { onError = fn; };

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = req.result;
      // Migrations explicites : une branche par version, jamais de suppression de données.
      if (e.oldVersion < 1) {
        for (const c of COLLECTIONS) {
          const s = d.createObjectStore(c, { keyPath: 'id' });
          if (c === 'sessions') { s.createIndex('startedAt', 'startedAt'); s.createIndex('status', 'status'); }
          if (c === 'chapters') s.createIndex('subjectId', 'subjectId');
          if (c === 'reviews') s.createIndex('due', 'due');
        }
        d.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function init() {
  db = await openDB();
  const names = [...COLLECTIONS, 'settings'];
  const tx = db.transaction(names, 'readonly');
  const all = await Promise.all(names.map((n) => reqP(tx.objectStore(n).getAll())));
  COLLECTIONS.forEach((c, i) => {
    mem[c] = new Map(all[i].map((o) => [o.id, o]));
    cache[c] = null;
  });
  settings = {};
  for (const s of all[all.length - 1]) settings[s.key] = s.value;
  try { navigator.storage?.persist?.(); } catch { /* optionnel */ }
}

function enqueue(fn) {
  pending = pending.then(fn).catch((e) => { console.error(e); onError(e); });
  return pending;
}

function notify() {
  if (notifyQueued) return;
  notifyQueued = true;
  queueMicrotask(() => { notifyQueued = false; listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); });
}

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const flush = () => pending;

export function all(c) {
  if (!cache[c]) cache[c] = Array.from(mem[c].values());
  return cache[c];
}
export const get = (c, id) => mem[c].get(id);

export function put(c, obj, { silent = false } = {}) {
  const now = Date.now();
  const rec = { ...obj, id: obj.id || uid(), createdAt: obj.createdAt || now, updatedAt: now };
  mem[c].set(rec.id, rec);
  cache[c] = null;
  enqueue(() => new Promise((res, rej) => {
    const tx = db.transaction(c, 'readwrite');
    tx.objectStore(c).put(rec);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  }));
  if (!silent) notify();
  return rec;
}

export function putMany(entries) {
  // entries: [[collection, obj], ...] dans une seule transaction
  const recs = [];
  const now = Date.now();
  for (const [c, obj] of entries) {
    const rec = { ...obj, id: obj.id || uid(), createdAt: obj.createdAt || now, updatedAt: now };
    mem[c].set(rec.id, rec); cache[c] = null; recs.push([c, rec]);
  }
  const names = [...new Set(recs.map((r) => r[0]))];
  enqueue(() => new Promise((res, rej) => {
    const tx = db.transaction(names, 'readwrite');
    recs.forEach(([c, r]) => tx.objectStore(c).put(r));
    tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  }));
  notify();
  return recs.map((r) => r[1]);
}

export function del(c, id) { return delMany([[c, id]]); }

export function delMany(entries) {
  for (const [c, id] of entries) { mem[c].delete(id); cache[c] = null; }
  const names = [...new Set(entries.map((e) => e[0]))];
  enqueue(() => new Promise((res, rej) => {
    const tx = db.transaction(names, 'readwrite');
    entries.forEach(([c, id]) => tx.objectStore(c).delete(id));
    tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  }));
  notify();
}

export const getSetting = (k, d) => (k in settings ? settings[k] : d);
export function setSetting(k, v) {
  settings[k] = v;
  enqueue(() => new Promise((res, rej) => {
    const tx = db.transaction('settings', 'readwrite');
    tx.objectStore('settings').put({ key: k, value: v });
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  }));
  notify();
}
export const allSettings = () => ({ ...settings });

/** Suppression en cascade ; renvoie un instantané pour pouvoir annuler. */
export function cascade(kind, id) {
  const snap = [];
  const add = (c, o) => { if (o) snap.push([c, o]); };
  if (kind === 'subject') {
    add('subjects', get('subjects', id));
    const chs = all('chapters').filter((c) => c.subjectId === id);
    chs.forEach((c) => add('chapters', c));
    all('sessions').filter((s) => s.subjectId === id).forEach((s) => add('sessions', s));
    const chIds = new Set(chs.map((c) => c.id));
    all('reviews').filter((r) => chIds.has(r.chapterId)).forEach((r) => add('reviews', r));
    all('assessments').filter((a) => a.subjectId === id).forEach((a) => {
      add('assessments', a);
      all('errors').filter((e) => e.assessmentId === a.id).forEach((e) => add('errors', e));
    });
    all('goals').filter((g) => g.subjectId === id).forEach((g) => add('goals', g));
  } else if (kind === 'chapter') {
    const ids = new Set([id, ...all('chapters').filter((c) => c.parentId === id).map((c) => c.id)]);
    ids.forEach((i) => add('chapters', get('chapters', i)));
    all('reviews').filter((r) => ids.has(r.chapterId)).forEach((r) => add('reviews', r));
    all('errors').filter((e) => ids.has(e.chapterId)).forEach((e) => add('errors', e));
    // les sessions gardent leur historique : elles perdent seulement le lien au chapitre
    all('sessions').filter((s) => ids.has(s.chapterId)).forEach((s) => {
      add('sessions', s);
    });
  } else if (kind === 'assessment') {
    add('assessments', get('assessments', id));
    all('errors').filter((e) => e.assessmentId === id).forEach((e) => add('errors', e));
  } else if (kind === 'session') {
    add('sessions', get('sessions', id));
  } else if (kind === 'goal') {
    add('goals', get('goals', id));
  }
  const snapshot = snap.map(([c, o]) => [c, { ...o }]);
  if (kind === 'chapter') {
    const detach = snapshot.filter((s) => s[0] === 'sessions').map(([, s]) => ['sessions', { ...s, chapterId: null }]);
    const rm = snapshot.filter((s) => s[0] !== 'sessions').map(([c, o]) => [c, o.id]);
    delMany(rm);
    if (detach.length) putMany(detach);
    return { snapshot, restore: () => putMany(snapshot) };
  }
  delMany(snapshot.map(([c, o]) => [c, o.id]));
  return { snapshot, restore: () => putMany(snapshot) };
}

/** Export JSON complet. */
export function exportAll() {
  const data = {};
  for (const c of COLLECTIONS) data[c] = all(c);
  return { app: 'studyos', version: FORMAT_VERSION, exportedAt: new Date().toISOString(), data, settings: allSettings() };
}

/** Remplacement atomique : une seule transaction, tout ou rien. */
export async function replaceAll(dump) {
  const names = [...COLLECTIONS, 'settings'];
  await pending;
  await new Promise((res, rej) => {
    const tx = db.transaction(names, 'readwrite');
    for (const n of names) tx.objectStore(n).clear();
    for (const c of COLLECTIONS) for (const o of dump.data[c] || []) tx.objectStore(c).put(o);
    for (const [k, v] of Object.entries(dump.settings || {})) tx.objectStore('settings').put({ key: k, value: v });
    tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('abort'));
  });
  for (const c of COLLECTIONS) { mem[c] = new Map((dump.data[c] || []).map((o) => [o.id, o])); cache[c] = null; }
  settings = { ...(dump.settings || {}) };
  notify();
}

export async function wipe() {
  await replaceAll({ data: {}, settings: {} });
}
