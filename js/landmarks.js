// Sky landmarks: milestones leave something lasting on your map — a comet
// that circles, a coloured nebula, a planet with rings. Each one is placed
// once, on the outskirts of the galaxy you were exploring when you earned it.

import { state, derived, hashStr } from './store.js';
import { GALAXIES } from './seed.js';
import { practiceStreak } from './progress.js';
import { orbitStreak } from './daily.js';

const count = (o) => Object.keys(o || {}).length;
const answered = () => Object.values(state.history?.days || {}).reduce((a, d) => a + (d.total || 0), 0);
const stories = () => Object.values(state.galaxies || {}).filter((g) => g.book).length;
const learned = () => (state.notebook || []).filter((e) => e.learned).length;

// kind: comet | nebula | planet. colors: [main, second]
export const LANDMARKS = [
  { id: 'stars-25', kind: 'comet', name: 'Comet Prima', what: 'Light 25 stars', target: 25, value: () => derived.litCount, colors: ['#9fe8ff', '#5fb8ff'] },
  { id: 'stars-100', kind: 'planet', name: 'Centauri', what: 'Light 100 stars', target: 100, value: () => derived.litCount, colors: ['#ffcf8a', '#d98b5f'] },
  { id: 'stars-250', kind: 'nebula', name: 'The Lexicon Nebula', what: 'Light 250 stars', target: 250, value: () => derived.litCount, colors: ['#ff7ac8', '#7a8cff'] },
  { id: 'stars-500', kind: 'planet', name: 'Vox Major', what: 'Light 500 stars', target: 500, value: () => derived.litCount, colors: ['#9ef0c8', '#4fa8a0'] },
  { id: 'const-1', kind: 'comet', name: 'Comet Syntax', what: 'Save your first constellation', target: 1, value: () => count(state.constellations), colors: ['#d6c2ff', '#9a7bff'] },
  { id: 'const-10', kind: 'nebula', name: 'The Pattern Cloud', what: 'Save 10 constellations', target: 10, value: () => count(state.constellations), colors: ['#7ae6ff', '#b67aff'] },
  { id: 'const-30', kind: 'planet', name: 'Grammaticus', what: 'Save 30 constellations', target: 30, value: () => count(state.constellations), colors: ['#c7b2ff', '#7d6bd6'] },
  { id: 'answers-100', kind: 'comet', name: 'Comet Hundred', what: 'Answer 100 practice questions', target: 100, value: answered, colors: ['#ffe58a', '#ffb35c'] },
  { id: 'answers-500', kind: 'nebula', name: 'The Drill Nebula', what: 'Answer 500 practice questions', target: 500, value: answered, colors: ['#ffb35c', '#ff6f91'] },
  { id: 'answers-2000', kind: 'planet', name: 'Fluentia', what: 'Answer 2,000 practice questions', target: 2000, value: answered, colors: ['#ffd27a', '#ff8f6b'] },
  { id: 'streak-3', kind: 'comet', name: 'Comet Tre', what: 'Practise 3 days in a row', target: 3, value: practiceStreak, colors: ['#a8ffb0', '#4fd18b'] },
  { id: 'streak-7', kind: 'nebula', name: 'The Weekday Veil', what: 'Practise 7 days in a row', target: 7, value: practiceStreak, colors: ['#6ff2b4', '#5fa8ff'] },
  { id: 'streak-30', kind: 'planet', name: 'Constantia', what: 'Practise 30 days in a row', target: 30, value: practiceStreak, colors: ['#b4f5e0', '#5fc6c0'] },
  { id: 'orbit-7', kind: 'comet', name: 'Comet Orbita', what: 'Complete the daily orbit 7 days in a row', target: 7, value: orbitStreak, colors: ['#ffffff', '#9fc4ff'] },
  { id: 'story-1', kind: 'nebula', name: 'The Storyteller’s Nebula', what: 'Write a story in Story Studio', target: 1, value: stories, colors: ['#ff9b7a', '#ffd25e'] },
  { id: 'story-5', kind: 'planet', name: 'Fabula', what: 'Write 5 stories', target: 5, value: stories, colors: ['#ffb08a', '#c46b9f'] },
  { id: 'learned-10', kind: 'comet', name: 'Comet Emendo', what: 'Learn 10 mistakes from your notebook', target: 10, value: learned, colors: ['#ff9b9b', '#ff6f6f'] },
  { id: 'galaxy-3', kind: 'nebula', name: 'The Traveller’s Veil', what: 'Reach 3 galaxies', target: 3, value: () => (derived.galaxiesSeen || []).length, colors: ['#8fb4ff', '#6ff2b4'] },
  { id: 'galaxy-6', kind: 'planet', name: 'Ultima', what: 'Reach all 6 galaxies', target: 6, value: () => (derived.galaxiesSeen || []).length, colors: ['#ff8fd6', '#8fb4ff'] },
];

export const KIND_NAME = { comet: 'comet', nebula: 'nebula', planet: 'ringed planet' };
export const defOf = (id) => LANDMARKS.find((l) => l.id === id);
const book = () => (state.landmarks ||= {});
export const earned = () => LANDMARKS.filter((l) => book()[l.id]).map((l) => ({ ...l, ...book()[l.id] }));
export const upcoming = () => LANDMARKS.filter((l) => !book()[l.id]);
export const placed = () => book();

/** The outskirts of the galaxy you are exploring, clear of other landmarks. */
function place(def) {
  const seen = derived.galaxiesSeen?.length ? derived.galaxiesSeen : [0];
  const gi = Math.max(...seen);
  const g = GALAXIES[gi] || GALAXIES[0];
  // a universe without levels keeps everything near the middle: use its own extent
  const lit = derived.list.filter((w) => w.lit && (w.gal || 0) === gi);
  const cx = lit.length ? lit.reduce((a, w) => a + w.x, 0) / lit.length : g.x;
  const cy = lit.length ? lit.reduce((a, w) => a + w.y, 0) / lit.length : g.y;
  const reach = lit.length ? Math.max(600, ...lit.map((w) => Math.hypot(w.x - cx, w.y - cy))) : 900;
  const others = Object.values(book());
  const h = hashStr(def.id);
  let best = null;
  for (let k = 0; k < 40; k++) {
    const ang = ((h % 360) / 360) * Math.PI * 2 + k * 2.39996;
    const rad = reach + 260 + (k % 5) * 120;
    const p = { x: Math.round(cx + Math.cos(ang) * rad * 1.15), y: Math.round(cy + Math.sin(ang) * rad * 0.9) };
    best = p;
    if (others.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 520)) break;
  }
  return best;
}

/** Newly reached milestones, placed and saved. */
export function checkLandmarks() {
  if (!state?.pack) return [];
  const got = [];
  for (const def of LANDMARKS) {
    if (book()[def.id]) continue;
    let v = 0;
    try { v = def.value() || 0; } catch { v = 0; }
    if (v < def.target) continue;
    book()[def.id] = { at: Date.now(), ...place(def) };
    got.push({ ...def, ...book()[def.id] });
  }
  return got;
}

export function progressOf(def) {
  let v = 0;
  try { v = def.value() || 0; } catch { v = 0; }
  return Math.min(def.target, v);
}
