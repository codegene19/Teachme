// Drift: autopilot. The camera flies star to star along freshly generated
// sentences while a voice reads them aloud — listening practice. After each
// one it waits: Space for the next, S to hear it again (or Auto to keep going).

import { state, derived, bumpSeen, bumpStat, commit } from './store.js';
import { sentenceSegments, paragraphSegments, pickRandom, optionsFor } from './language.js';
import { app, h, fill, $, toast, sleep } from './ui.js';
import { chime, speak, stopSpeaking, unlockAudio } from './sfx.js';
import { speechOpts } from './panels.js';
import { randomSentence, randomStory, canGenerate } from './generate.js';

const root = $('#drift');
const textEl = $('#driftText');
const nameEl = $('#driftName');
let running = false;
let runId = 0;

export function initDrift() {
  app.drift = { start, stop, isOn: () => running, key: driftKey, next: () => command('next'), repeat: () => command('repeat') };
}

function randomize(tokens) {
  return tokens.map((t) => {
    if (!t.var) return { ...t };
    return { ...t, wordId: pickRandom(optionsFor(t, state.words, derived.orbit)) || t.wordId };
  });
}

function nextScene() {
  const consts = Object.values(state.constellations);
  const gals = Object.values(state.galaxies);
  // Mostly brand-new sentences and stories from your patterns; sometimes your saved ones.
  const roll = Math.random();
  if (canGenerate() && (roll < 0.35 || !consts.length)) {
    const story = roll < 0.15 && randomStory(Math.random() < 0.5 ? 2 : 3);
    if (story && story.parts.length) return { name: 'a new story', segs: paragraphSegments(story.parts, story.joins, state.words) };
    const s = randomSentence();
    if (s) {
      const segs = sentenceSegments(s.tokens, state.words, { end: s.end });
      segs.push({ kind: 'punct', text: s.end, sep: '' });
      return { name: s.name, segs };
    }
  }
  const useGalaxy = gals.length && Math.random() < 0.3;
  if (useGalaxy) {
    const g = pickRandom(gals);
    const parts = g.parts.map((p) => ({ ...p, tokens: randomize(p.tokens) }));
    const links = derived.orbit.link || [];
    const joins = g.joins.map((j) => (j && links.length ? pickRandom(links) : j));
    return { name: g.name, segs: paragraphSegments(parts, joins, state.words) };
  }
  const c = pickRandom(consts);
  const tokens = randomize(c.tokens);
  const segs = sentenceSegments(tokens, state.words, { end: c.end });
  segs.push({ kind: 'punct', text: c.end, sep: '' });
  return { name: c.name, segs };
}

// After each sentence Drift waits for you: Space (or Next) for a new one,
// S (or Repeat) to hear it again. "Auto" brings back the hands-free flight.
let cmd = null;          // 'next' | 'repeat' | null
let wake = null;         // resolves the current wait when a command comes
const command = (c) => {
  if (!running) return;
  cmd = c;
  stopSpeaking();
  wake?.();
};
const waitFor = (ms) => new Promise((r) => {
  wake = r;
  if (ms != null) setTimeout(r, ms);
});
const auto = () => !!state.settings.driftAuto;

function renderControls(waiting) {
  isWaiting = waiting;
  root.classList.toggle('waiting', waiting && !auto());
  fill($('#driftControls'),
    h('button', { class: 'btn ghost', onclick: () => command('repeat'), title: 'Hear it again (S)' }, 'Repeat ', h('kbd', {}, 'S')),
    h('button', { class: `btn ${waiting && !auto() ? 'primary' : 'ghost'}`, onclick: () => command('next'), title: 'Next sentence (Space)' }, 'Next ', h('kbd', {}, 'Space')),
    h('div', { class: 'drift-mode', role: 'radiogroup', 'aria-label': 'Drift mode (A)', title: 'Switch with A' },
      [['manual', 'Manual', 'Wait for me after each sentence'], ['auto', 'Auto', 'Keep drifting by itself']].map(([m, label, tip]) => h('button', {
        class: `drift-mode-btn${(m === 'auto') === auto() ? ' active' : ''}`, role: 'radio', 'aria-checked': String((m === 'auto') === auto()), title: tip,
        onclick: () => setMode(m === 'auto'),
      }, label)),
      h('kbd', {}, 'A')),
    h('button', { class: 'btn ghost', onclick: stop }, 'End ', h('kbd', {}, 'Esc')));
}

let isWaiting = false;
function setMode(on) {
  if (on === auto()) return;
  state.settings.driftAuto = on;
  commit();
  renderControls(isWaiting);
  // switching to Auto while it waits for you: carry on straight away
  if (on && isWaiting) command('next');
}

/** Fly through one scene and read it aloud; returns early when you press a key. */
async function play(scene, id) {
  const wordSegs = scene.segs.filter((s) => s.wordId);
  const ids = wordSegs.map((s) => s.wordId);
  nameEl.textContent = scene.name;
  const spans = [];
  fill(textEl, ...scene.segs.flatMap((s) => {
    if (!s.wordId) return [h('span', { class: 'end' }, s.text)];
    const c = state.categories[s.slot] || state.categories[s.cat] || state.categories.uncharted;
    const el = h('span', { class: 'w' + (s.isVar || s.kind === 'join' ? ' var' : ''), style: { '--c': c.color } }, s.text);
    spans.push(el);
    return [s.sep, el];
  }));
  textEl.classList.remove('in');
  void textEl.offsetWidth;
  textEl.classList.add('in');
  app.space.setPath(ids);
  const live = () => running && id === runId && !cmd;
  const text = scene.segs.map((s) => s.sep + s.text).join('');
  const spoken = speak(text, { ...speechOpts(), rate: Math.min(state.settings.rate, 0.95) });
  for (let i = 0; i < ids.length && live(); i++) {
    const w = state.words[ids[i]];
    spans.forEach((el, k) => el.classList.toggle('say', k === i));
    app.space.setCursor(i);
    app.space.focusWord(ids[i], 1.05, 700);
    chime(w.cat, { gain: 0.22, dur: 1.2 });
    await Promise.race([sleep(720), waitFor()]);
  }
  spans.forEach((el) => el.classList.remove('say'));
  app.space.setCursor(-1);
  if (live()) await Promise.race([spoken, waitFor()]);
  if (!running || id !== runId) return;
  if (!scene.counted) { scene.counted = true; bumpSeen(ids); commit(); }
  if (!cmd) app.space.fitIds(ids, { maxZ: 0.9, dur: 1400 });
}

export async function start() {
  if (running) return;
  if (!Object.keys(state.constellations).length && !canGenerate()) {
    toast({ kind: 'info', title: 'Nothing to drift through yet', body: 'Light a few more stars so a pattern can form.' });
    return;
  }
  unlockAudio();
  app.forge.close();
  app.galaxy.close();
  app.log.close();
  app.panels.closeStarCard();
  running = true;
  cmd = null;
  const id = ++runId;
  root.hidden = false;
  document.body.classList.add('drifting');
  // keep the focused star above the subtitles
  app.space.setInsets({ top: 0, bottom: Math.min(320, window.innerHeight * 0.38), right: 0 });
  bumpStat('drifts');
  commit();
  let scene = nextScene();
  while (running && id === runId) {
    renderControls(false);
    await play(scene, id);
    if (!running || id !== runId) break;
    if (!cmd) {
      renderControls(true);
      await waitFor(auto() ? 1700 : null);
      if (!running || id !== runId) break;
    }
    const c = cmd || 'next';
    cmd = null;
    if (c === 'next') scene = nextScene();
  }
}

/** Keys while drifting: S repeats, Space goes on. Returns true when handled. */
export function driftKey(e) {
  if (!running) return false;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'spacebar' || k === 'arrowright' || k === 'enter') { command('next'); return true; }
  if (k === 's' || k === 'r') { command('repeat'); return true; }
  if (k === 'a') { setMode(!auto()); return true; }
  return false;
}

export function stop() {
  if (!running) return;
  running = false;
  runId++;
  cmd = null;
  wake?.();
  stopSpeaking();
  root.hidden = true;
  document.body.classList.remove('drifting');
  app.updateInsets?.();
  app.space.setPath(null);
  app.space.setCursor(-1);
  app.space.fitAll({ dur: 1400 });
}
