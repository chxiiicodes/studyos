// Domaine : fonctions pures, aucune dépendance au navigateur. Testées dans tests/domain.test.mjs.
export const MIN_EXERCISES = 10;      // sous ce seuil : « données insuffisantes »
export const MASTERY_WINDOW = 10;     // maîtrise = N dernières sessions avec exercices
export const STEPS = [1, 3, 7, 14, 30];
export const TYPES = [['cours', 'Cours'], ['exercices', 'Exercices'], ['revision', 'Révision'], ['examen', 'Examen blanc']];
export const ERROR_TYPES = [['comprehension', 'Compréhension'], ['raisonnement', 'Raisonnement'], ['calcul', 'Calcul'], ['temps', 'Temps'], ['cours', 'Maîtrise du cours']];
export const STATUTS = [['nonCommence', 'Non commencé', 'À faire'], ['enCours', 'En cours', 'En cours'], ['maitrise', 'Maîtrisé', 'Maîtrisé']];
const DAY = 86400000;

// ---------- Dates (heure locale ; une session est comptée au jour de son début) ----------
export const startOfDay = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); };
export const startOfWeek = (ts) => { const d = new Date(startOfDay(ts)); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return d.getTime(); };
export const dayKey = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export function dayDiff(from, to) { // nombre de jours calendaires entre deux instants (sûr face à l'heure d'été)
  const a = new Date(from), b = new Date(to);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
}
export const greeting = (ts) => (new Date(ts).getHours() < 18 ? 'Bonjour' : 'Bonsoir');

// ---------- Formats ----------
export function fmtDur(min) {
  min = Math.max(0, Math.round(Number.isFinite(min) ? min : 0));
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return m + ' min';
  return h + ' h ' + String(m).padStart(2, '0');
}
export function fmtClock(ms) {
  const s = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
  return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
}
export const fmtHour = (ts) => { const d = new Date(ts); return d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0'); };
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const fmtDayLong = (ts) => { const d = new Date(ts); const s = DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; return s[0].toUpperCase() + s.slice(1); };
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const fmtDayShort = (ts) => { const d = new Date(ts); return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()]; };
export const pct = (x) => (Number.isFinite(x) ? Math.round(x * 100) : 0);
export const clamp01 = (x) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

// ---------- Sessions ----------
export function sessionMs(s, now) {
  if (!s || !Number.isFinite(s.startedAt)) return 0;
  const end = Number.isFinite(s.endedAt) ? s.endedAt : now;
  return Math.max(0, end - s.startedAt); // jamais négatif, même si l'heure du téléphone change
}
export const sessionMin = (s, now) => Math.floor(sessionMs(s, now) / 60000);
export const isDone = (s) => s && s.status === 'done';
export const exTotal = (e) => (e ? (e.i | 0) + (e.a | 0) + (e.f | 0) : 0);

export function mastery(sessions, windowN = MASTERY_WINDOW) {
  const list = sessions.filter((s) => isDone(s) && exTotal(s.ex) > 0).sort((a, b) => b.startedAt - a.startedAt).slice(0, windowN);
  let i = 0, a = 0, f = 0;
  for (const s of list) { i += s.ex.i | 0; a += s.ex.a | 0; f += s.ex.f | 0; }
  const total = i + a + f;
  return { i, a, f, total, sessions: list.length, enough: total >= MIN_EXERCISES, pct: total > 0 ? i / total : null };
}
export const masteryLabel = (m) => (!m.enough ? null : m.pct >= 0.8 ? 'solide' : m.pct < 0.5 ? 'renforcer' : 'ok');

export function sumMinutes(sessions, from, to, now, filter) {
  let t = 0;
  for (const s of sessions) {
    if (!isDone(s) || s.startedAt < from || s.startedAt >= to) continue;
    if (filter && !filter(s)) continue;
    t += sessionMin(s, now);
  }
  return t;
}
export function sumExercises(sessions, from, to, filter) {
  let t = 0;
  for (const s of sessions) {
    if (!isDone(s) || s.startedAt < from || s.startedAt >= to) continue;
    if (filter && !filter(s)) continue;
    t += exTotal(s.ex);
  }
  return t;
}

export function streak(sessions, now) {
  const days = new Set();
  for (const s of sessions) if (isDone(s) && sessionMin(s, now) >= 1) days.add(dayKey(s.startedAt));
  let current = 0;
  let cursor = startOfDay(now);
  if (!days.has(dayKey(cursor))) cursor = addDays(cursor, -1); // la série n'est cassée qu'à la fin du jour
  while (days.has(dayKey(cursor))) { current++; cursor = addDays(cursor, -1); }
  const sorted = [...days].sort();
  let best = 0, run = 0, prev = null;
  for (const k of sorted) {
    const [y, m, d] = k.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    run = prev !== null && dayDiff(prev, t) === 1 ? run + 1 : 1;
    best = Math.max(best, run); prev = t;
  }
  return { current, best };
}

// ---------- Objectifs ----------
export function goalPeriod(goal, now) {
  const ref = goal.recurring ? now : (goal.periodStart ?? now);
  if (goal.period === 'week') { const s = startOfWeek(ref); return [s, addDays(s, 7)]; }
  const s = startOfDay(ref); return [s, addDays(s, 1)];
}
export function goalProgress(goal, sessions, chapters, now) {
  const [from, to] = goalPeriod(goal, now);
  const f = goal.subjectId ? (s) => s.subjectId === goal.subjectId : null;
  let value = 0;
  if (goal.metric === 'minutes') value = sumMinutes(sessions, from, to, now, f);
  else if (goal.metric === 'exercises') value = sumExercises(sessions, from, to, f);
  else value = chapters.filter((c) => c.statut === 'maitrise' && c.statutAt >= from && c.statutAt < to && (!goal.subjectId || c.subjectId === goal.subjectId)).length;
  const target = Math.max(1, goal.target || 1);
  const ended = now >= to;
  const met = value >= target;
  let state = 'active';
  if (goal.status === 'abandoned') state = 'abandoned';
  else if (met) state = 'done';
  else if (ended) state = 'missed';
  return { value, target, ratio: clamp01(value / target), met, state, from, to };
}

// ---------- Révisions (J+1/3/7/14/30) ----------
export function planReviews(chapterId, fromTs) {
  return STEPS.map((d) => ({ chapterId, step: d, due: startOfDay(addDays(fromTs, d)), result: null, doneAt: null }));
}
export const pendingFor = (reviews, chapterId) => reviews.filter((r) => r.chapterId === chapterId && !r.result);
export const shouldPlan = (reviews, chapterId) => pendingFor(reviews, chapterId).length === 0;
export function dueReviews(reviews, now) {
  const end = addDays(startOfDay(now), 1);
  return reviews.filter((r) => !r.result && r.due < end).sort((a, b) => a.due - b.due);
}
/** Renvoie { update, add, removeIds } : acquis → étape suivante ; hésitant → répète ; oublié → retour à J+1. */
export function applyReview(task, result, reviews, now) {
  const update = { ...task, result, doneAt: now };
  const add = []; const removeIds = [];
  if (result === 'hesitant') {
    add.push({ chapterId: task.chapterId, step: task.step, due: startOfDay(addDays(now, 2)), result: null, doneAt: null });
  } else if (result === 'oublie') {
    pendingFor(reviews, task.chapterId).forEach((r) => { if (r.id !== task.id) removeIds.push(r.id); });
    add.push(...planReviews(task.chapterId, now));
  }
  return { update, add, removeIds, finishedCycle: result === 'acquis' && task.step === STEPS[STEPS.length - 1] };
}

// ---------- Statistiques ----------
export function chapterInfo(chapter, sessions, reviews, errors, now) {
  const mine = sessions.filter((s) => s.chapterId === chapter.id && isDone(s));
  const m = mastery(mine);
  const minutes = mine.reduce((t, s) => t + sessionMin(s, now), 0);
  const lastDone = reviews.filter((r) => r.chapterId === chapter.id && r.result).reduce((mx, r) => Math.max(mx, r.doneAt || 0), 0);
  const lastRevSession = mine.filter((s) => s.type === 'revision').reduce((mx, s) => Math.max(mx, s.startedAt), 0);
  const lastTouch = mine.reduce((mx, s) => Math.max(mx, s.startedAt), 0);
  const lastReview = Math.max(lastDone, lastRevSession) || null;
  const courseErrors = errors.filter((e) => e.chapterId === chapter.id && e.type === 'cours').length;
  const anyErrors = errors.filter((e) => e.chapterId === chapter.id).length;
  return { m, minutes, lastReview, lastTouch: lastTouch || null, courseErrors, anyErrors, sessions: mine.length };
}

export function watchList(chapters, sessions, reviews, errors, now) {
  const out = [];
  for (const c of chapters) {
    const info = chapterInfo(c, sessions, reviews, errors, now);
    if (info.sessions === 0 && info.anyErrors === 0) continue;
    const reasons = [];
    if (info.m.enough && info.m.pct < 0.5) reasons.push('maîtrise faible');
    const ref = info.lastReview || info.lastTouch;
    const age = ref ? dayDiff(ref, now) : null;
    if (c.statut !== 'maitrise' && age !== null && age >= 14 && info.sessions > 0) reasons.push('révision ancienne');
    if (info.courseErrors >= 2) reasons.push('erreurs d’examen récurrentes');
    if (!reasons.length) continue;
    out.push({ chapter: c, info, reasons, age, score: reasons.length * 10 + (info.m.enough ? (1 - info.m.pct) * 5 : 0) });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function timeMasteryGap(chapters, sessions, reviews, errors, now) {
  return chapters.map((c) => ({ chapter: c, info: chapterInfo(c, sessions, reviews, errors, now) }))
    .filter((x) => x.info.minutes >= 180 && x.info.m.enough && x.info.m.pct < 0.5)
    .sort((a, b) => b.info.minutes - a.info.minutes);
}

export function dailyBuckets(sessions, now, range, semesterStart) {
  const today = startOfDay(now);
  const buckets = [];
  if (range === 'semester') {
    const first = startOfWeek(semesterStart ?? addDays(today, -112));
    let s = first; let guard = 0;
    while (s <= today && guard++ < 60) { buckets.push({ from: s, to: addDays(s, 7), label: dayShort(s) }); s = addDays(s, 7); }
    const lim = buckets.slice(-16);
    return lim.map((b) => ({ ...b, min: sumMinutes(sessions, b.from, b.to, now) }));
  }
  const n = range === '30' ? 30 : 7;
  for (let i = n - 1; i >= 0; i--) { const s = addDays(today, -i); buckets.push({ from: s, to: addDays(s, 1), label: n === 7 ? DAYS[new Date(s).getDay()][0].toUpperCase() : '' }); }
  return buckets.map((b) => ({ ...b, min: sumMinutes(sessions, b.from, b.to, now) }));
}
const dayShort = (s) => new Date(s).getDate() + '/' + (new Date(s).getMonth() + 1);

export function rangeBounds(now, range, semesterStart) {
  const today = startOfDay(now); const end = addDays(today, 1);
  if (range === '7') return [addDays(today, -6), end, addDays(today, -13), addDays(today, -6)];
  if (range === '30') return [addDays(today, -29), end, addDays(today, -59), addDays(today, -29)];
  const s = semesterStart ?? addDays(today, -112);
  const len = end - s; return [s, end, s - len, s];
}
/** Phrase de lecture : seulement si la période précédente a assez de données. */
export function compareSentence(cur, prev) {
  if (prev < 60) return null;
  const d = Math.round(((cur - prev) / prev) * 100);
  if (Math.abs(d) < 5) return 'Temps d’étude stable par rapport à la période précédente.';
  return d > 0 ? 'Tu as étudié ' + d + ' % de plus que la période précédente.' : 'Tu as étudié ' + Math.abs(d) + ' % de moins que la période précédente.';
}

export function heatmap(sessions, now) {
  const today = startOfDay(now);
  const lastMonday = startOfWeek(today);
  const first = addDays(lastMonday, -11 * 7);
  const cells = [];
  for (let w = 0; w < 12; w++) for (let d = 0; d < 7; d++) {
    const from = addDays(first, w * 7 + d);
    const future = from > today;
    const min = future ? 0 : sumMinutes(sessions, from, addDays(from, 1), now);
    cells.push({ from, min, future, level: min <= 0 ? 0 : min < 30 ? 1 : min < 60 ? 2 : min < 120 ? 3 : 4 });
  }
  return cells;
}

export function plannedVsDone(goals, sessions, now, n = 6) {
  const thisWeek = startOfWeek(now);
  const weeks = [];
  for (let i = n - 1; i >= 0; i--) {
    const from = addDays(thisWeek, -7 * i); const to = addDays(from, 7);
    let planned = 0;
    for (const g of goals) {
      if (g.metric !== 'minutes' || g.subjectId || g.status === 'abandoned') continue;
      if (g.recurring) {
        if ((g.createdAt || 0) >= to) continue;
        planned += g.period === 'week' ? g.target : g.target * 7;
      } else {
        const ps = g.periodStart ?? g.createdAt;
        if (ps >= from && ps < to) planned += g.target;
      }
    }
    weeks.push({ from, to, planned: planned || null, done: sumMinutes(sessions, from, to, now) });
  }
  return weeks;
}

export function scoreVsTime(subjects, assessments, sessions, now) {
  return subjects.map((s) => {
    const scores = assessments.filter((a) => a.subjectId === s.id && Number.isFinite(a.score) && a.max > 0);
    const avg = scores.length ? scores.reduce((t, a) => t + a.score / a.max, 0) / scores.length : null;
    const minutes = sumMinutes(sessions, 0, Infinity, now, (x) => x.subjectId === s.id);
    return { subject: s, avg, n: scores.length, minutes };
  }).filter((x) => x.n > 0 || x.minutes > 0);
}

export function errorDistribution(errors) {
  const total = errors.length;
  return ERROR_TYPES.map(([k, l]) => ({ key: k, label: l, n: errors.filter((e) => e.type === k).length })).map((x) => ({ ...x, share: total ? x.n / total : 0 })).sort((a, b) => b.n - a.n);
}

// ---------- Notes : visée, obtenue, moyennes, prévisions ----------
export const isGraded = (a) => !!a && Number.isFinite(a.score) && a.max > 0;
export const hasTarget = (a) => !!a && Number.isFinite(a.target) && a.max > 0;
export const coefOf = (a) => (Number.isFinite(a?.coef) && a.coef > 0 ? a.coef : 1);
export const on20 = (v, max) => (max > 0 ? (v / max) * 20 : null);
export const fmtNum = (n) => String(+Number(n).toFixed(2)).replace('.', ',');
export const fmtGap = (g) => (g > 0.004 ? '+' : g < -0.004 ? '−' : '±') + fmtNum(Math.abs(g));
/** Écart note obtenue − note visée, dans le barème du devoir ; null si l'une des deux manque. */
export const gap = (a) => (isGraded(a) && hasTarget(a) ? a.score - a.target : null);
/** Devoir « raté » : 3 points sur 20 sous sa propre visée, ou sous 50 % quand aucune note n'était visée. */
export function isMiss(a) {
  if (!isGraded(a)) return false;
  return hasTarget(a) ? (a.score - a.target) / a.max <= -0.15 : a.score / a.max < 0.5;
}
/** Moyenne pondérée par les coefficients (coef absent = 1), ramenée sur 20. */
export function weightedAvg20(list) {
  let weight = 0, sum = 0, n = 0;
  for (const a of list) { if (!isGraded(a)) continue; const c = coefOf(a); weight += c; sum += c * on20(a.score, a.max); n++; }
  return weight > 0 ? { avg: sum / weight, weight, sum, n } : null;
}
export function subjectAverages(subjects, assessments) {
  return subjects.map((s) => { const r = weightedAvg20(assessments.filter((a) => a.subjectId === s.id)); return r ? { subject: s, ...r } : null; }).filter(Boolean);
}
/** Moyenne générale = moyenne des moyennes de matières (chaque matière compte autant). */
export const overallAverage = (avgs) => (avgs.length ? avgs.reduce((t, x) => t + x.avg, 0) / avgs.length : null);
/** Note (sur 20) à obtenir au prochain devoir pour atteindre la moyenne visée dans une matière. */
export function neededScore(cur, target20, coef = 1) {
  const W = cur?.weight || 0, S = cur?.sum || 0, c = coef > 0 ? coef : 1;
  const x = (target20 * (W + c) - S) / c;
  return { x, already: x <= 0, impossible: x > 20 };
}
export function scoreTrend(assessments) {
  return assessments.filter(isGraded).sort((a, b) => a.date - b.date)
    .map((a) => ({ id: a.id, subjectId: a.subjectId, date: a.date, title: a.title, v: on20(a.score, a.max), t: hasTarget(a) ? on20(a.target, a.max) : null }));
}
/** Tes prévisions sont-elles réalistes ? Écart moyen (sur 20) entre note obtenue et note visée. */
export function forecastAccuracy(assessments) {
  const items = assessments.filter((a) => isGraded(a) && hasTarget(a));
  const n = items.length;
  if (!n) return { n: 0, enough: false };
  const mean = items.reduce((t, a) => t + on20(a.score - a.target, a.max), 0) / n;
  return { n, enough: n >= 3, mean, hit: items.filter((a) => a.score >= a.target).length, label: mean >= 1 ? 'prudent' : mean <= -1 ? 'optimiste' : 'juste' };
}
/** Temps d'étude du sujet pendant les 14 jours précédant le devoir. */
export const minutesBefore = (a, sessions, now, days = 14) => sumMinutes(sessions, addDays(a.date, -days), a.date, now, (s) => s.subjectId === a.subjectId);
/** Compare la note moyenne des devoirs préparés longtemps et de ceux préparés peu (corrélation, pas preuve). */
export function studyScoreLink(assessments, sessions, now) {
  const pts = assessments.filter(isGraded).map((a) => ({ a, v: on20(a.score, a.max), min: minutesBefore(a, sessions, now) })).sort((x, y) => y.a.date - x.a.date);
  const n = pts.length;
  if (n < 4) return { pts, n, enough: false };
  const sorted = [...pts].sort((x, y) => x.min - y.min);
  const half = Math.floor(n / 2);
  const low = sorted.slice(0, half), high = sorted.slice(n - half);
  const avg = (l) => l.reduce((t, x) => t + x.v, 0) / l.length;
  const boundary = low[low.length - 1].min;
  return { pts, n, enough: high[0].min > boundary, low: avg(low), high: avg(high), boundary };
}

// ---------- Recherche ----------
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function searchSessions(sessions, subjects, chapters, q) {
  const n = norm(q).trim();
  const list = sessions.filter(isDone).sort((a, b) => b.startedAt - a.startedAt);
  if (!n) return list;
  const sj = new Map(subjects.map((s) => [s.id, s])), ch = new Map(chapters.map((c) => [c.id, c]));
  return list.filter((s) => norm(s.summary).includes(n) || norm(sj.get(s.subjectId)?.name).includes(n) || norm(ch.get(s.chapterId)?.title).includes(n));
}

// ---------- Export / import ----------
const csvCell = (v) => { const s = String(v ?? ''); return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function sessionsCsv(sessions, subjects, chapters, now) {
  const sj = new Map(subjects.map((s) => [s.id, s])), ch = new Map(chapters.map((c) => [c.id, c]));
  const head = ['date', 'debut', 'fin', 'duree_min', 'matiere', 'chapitre', 'type', 'independants', 'assistes', 'echoues', 'resume'];
  const rows = sessions.filter(isDone).sort((a, b) => a.startedAt - b.startedAt).map((s) => [
    dayKey(s.startedAt), fmtHour(s.startedAt), s.endedAt ? fmtHour(s.endedAt) : '', sessionMin(s, now),
    sj.get(s.subjectId)?.name || '', ch.get(s.chapterId)?.title || '', s.type || '', s.ex?.i | 0, s.ex?.a | 0, s.ex?.f | 0, s.summary || '',
  ]);
  return '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
}

const COLS = ['semesters', 'subjects', 'chapters', 'sessions', 'goals', 'reviews', 'assessments', 'errors'];
export function validateImport(obj, maxVersion = 1) {
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'Fichier illisible.' };
  if (obj.app !== 'studyos') return { ok: false, error: 'Ce fichier ne vient pas de StudyOS.' };
  if (!Number.isInteger(obj.version) || obj.version < 1) return { ok: false, error: 'Version de sauvegarde invalide.' };
  if (obj.version > maxVersion) return { ok: false, error: 'Sauvegarde créée par une version plus récente de StudyOS.' };
  if (!obj.data || typeof obj.data !== 'object') return { ok: false, error: 'Données manquantes.' };
  const ids = {};
  for (const c of COLS) {
    const arr = obj.data[c] ?? [];
    if (!Array.isArray(arr)) return { ok: false, error: 'Section « ' + c + ' » invalide.' };
    ids[c] = new Set();
    for (const o of arr) {
      if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !o.id) return { ok: false, error: 'Enregistrement invalide dans « ' + c + ' ».' };
      if (ids[c].has(o.id)) return { ok: false, error: 'Identifiant en double dans « ' + c + ' ».' };
      ids[c].add(o.id);
    }
  }
  for (const s of obj.data.sessions ?? []) {
    if (!Number.isFinite(s.startedAt) || (s.endedAt != null && !Number.isFinite(s.endedAt))) return { ok: false, error: 'Une session a des dates invalides.' };
    if (!['running', 'draft', 'done'].includes(s.status)) return { ok: false, error: 'Une session a un statut invalide.' };
  }
  for (const c of obj.data.chapters ?? []) if (!ids.subjects.has(c.subjectId)) return { ok: false, error: 'Un chapitre référence un sujet absente.' };
  const data = {}; for (const c of COLS) data[c] = obj.data[c] ?? [];
  const settings = obj.settings && typeof obj.settings === 'object' ? obj.settings : {};
  return { ok: true, dump: { data, settings } };
}
