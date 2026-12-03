// The mistake notebook: every slip in Practice, Eclipse and Story Studio,
// kept as "what you wrote → the right version → the rules". Review asks
// each one again; get it right twice and it moves to "learned".

import { state, persist } from './store.js';

const MAX = 300;
const LEARNED_AFTER = 2;

function book() {
  if (!Array.isArray(state.notebook)) state.notebook = [];
  return state.notebook;
}

const key = (e) => `${String(e.right).toLowerCase()}|${String(e.yours).toLowerCase()}`;

/**
 * Keep a mistake. entry: { from, yours, right, rules: [], english?, question?, tokens?, end? }.
 * The same slip again moves to the top and counts once more.
 */
export function addMistake(entry) {
  if (!entry?.right || !entry?.yours) return null;
  const b = book();
  const k = key(entry);
  const old = b.findIndex((e) => key(e) === k);
  const prev = old >= 0 ? b.splice(old, 1)[0] : null;
  const e = {
    id: prev?.id || `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(), times: (prev?.times || 0) + 1, rights: 0, learned: false,
    from: entry.from || 'Practice', yours: entry.yours, right: entry.right, rules: (entry.rules || []).slice(0, 4),
    ...(entry.english ? { english: entry.english } : {}), ...(entry.question ? { question: entry.question } : {}),
    ...(entry.tokens ? { tokens: entry.tokens.map((t) => ({ ...t })), end: entry.end || '.' } : {}),
  };
  b.unshift(e);
  if (b.length > MAX) b.length = MAX;
  persist();
  return e;
}

export const mistakes = () => book();
export const openMistakes = () => book().filter((e) => !e.learned);
export const reviewable = () => openMistakes().filter((e) => e.tokens?.length);

/** A review answer: two right in a row and it's learned; a miss starts over. */
export function reviewMistake(id, ok) {
  const e = book().find((x) => x.id === id);
  if (!e) return null;
  e.rights = ok ? (e.rights || 0) + 1 : 0;
  if (e.rights >= LEARNED_AFTER) { e.learned = true; e.learnedAt = Date.now(); }
  e.reviewedAt = Date.now();
  persist();
  return e;
}

export function setLearned(id, learned) {
  const e = book().find((x) => x.id === id);
  if (!e) return;
  e.learned = learned;
  if (!learned) e.rights = 0;
  persist();
}

export function removeMistake(id) {
  const b = book();
  const i = b.findIndex((x) => x.id === id);
  if (i >= 0) b.splice(i, 1);
  persist();
}
