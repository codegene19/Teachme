// Lexicosmos — boot and wiring.

import {
  importUniverse, exportUniverse,
  load, commit, state, derived, on, persist, saveNow, ignite, resolveBlueprint, markHint,
  pack, hasLevels, blueprints, levelProgress, levelUp,
} from './store.js';
import { sentenceText, formatBig } from './language.js';
import { createSpace } from './space.js';
import { app, $, $$, h, fill, icon, toast, trimToasts, caption, countUp, closeModal, hidePopover, isPopoverOpen, isModalOpen } from './ui.js';
import { unlockAudio, igniteSound, setSoundEnabled, speak, whenVoicesReady, voiceStatus } from './sfx.js';
import { initPanels, speechOpts, speechLang, aOrAn } from './panels.js';
import { initForge } from './forge.js';
import { initGalaxy } from './galaxy.js';
import { initLog } from './logbook.js';
import { initDrift } from './drift.js';
import { initEclipse } from './eclipse.js';
import { initPractice } from './practice.js';
import { initPwa } from './pwa.js';
import { initDaily } from './daily.js';
import { initStudio } from './studio.js';
import { dueIds } from './memory.js';
import { checkMissions, pendingMissions, doneCount, MISSIONS } from './missions.js';
import { checkLandmarks, defOf, KIND_NAME } from './landmarks.js';
import { runGenesis } from './genesis.js';
import { canGenerate } from './generate.js';
import { detectDisk, loadFromDisk, queueDiskSave, flushDiskNow, onDiskSave, diskInfo } from './disk.js';
import { restoreSaveFile, reconnect, queueFileSave, flushFileSave, onFileSave, saveFileInfo, fileSaving } from './savefile.js';
import { preparePiper, onPiperStatus, piperStatus } from './piper.js';
import { piperVoice } from './panels.js';

load();
// Run locally with run.py, the universe also lives in data/universe.json:
// start from whichever copy is newer, the browser's or the file's.
if (await detectDisk()) {
  const fromDisk = await loadFromDisk();
  if (fromDisk && (fromDisk.savedAt || 0) > (state.savedAt || 0)) {
    try { importUniverse(fromDisk); } catch (err) { console.warn('Could not load the saved file:', err); }
  }
}
// A save file you picked on your computer (Settings → Universe): the newer copy wins here too.
const newer = (u) => u && u.version && (u.savedAt || 0) > (state.savedAt || 0);
try {
  const fromFile = await restoreSaveFile();
  if (newer(fromFile)) importUniverse(fromFile);
} catch (err) { console.warn('Could not read the save file:', err); }
setSoundEnabled(state.settings.sound);

const space = createSpace($('#space'), {
  onStar: (id) => app.panels.openStarCard(id),
  onUnlit: (id) => igniteFromMap(id),
  onStarDouble: (id) => addFromMap(id),
  onBackground: () => app.panels.closeStarCard(),
  onLandmark: (id) => showLandmark(id),
});
app.space = space;
app.igniteFromMap = igniteFromMap;

// Notices scheduled for later belong to the universe they were made in: after
// switching language they're dropped instead of showing up in the new one.
let universeGen = 0;
const later = (fn, ms) => { const g = universeGen; setTimeout(() => { if (g === universeGen) fn(); }, ms); };

initPanels();
initForge();
initGalaxy();
initLog();
initDrift();
initEclipse();
initPractice();
initPwa();
initDaily();
initStudio();

function igniteFromMap(id) {
  unlockAudio();
  ignite(id);
}

// Double-click (or double-tap) a star: straight into the sentence.
function addFromMap(id) {
  if (app.drift.isOn() || !document.body.classList.contains('live')) return;
  unlockAudio();
  app.panels.closeStarCard();
  app.forge.addWord(id, { fromMap: true });
  markHint('doubleClickAdd');
}

// ------------------------------------------------------------ discovery
on('ignite', ({ id, newSector, quiet }) => {
  const w = state.words[id];
  const c = state.categories[w.cat];
  space.markLit(id);
  space.burst(id, newSector);
  igniteSound(w.cat);
  if (!quiet) {
    caption(w.text, w.gloss ? `“${w.gloss}” · ${c.label}` : `${c.label} · ${c.sector}`, c.color);
    if (state.settings.speakOnIgnite) speak(w.text, speechOpts());
  }
  if (newSector) space.markNebula(c.id);
  // The very first sector is announced by the caption; later ones get a toast.
  if (newSector && w.cat !== 'uncharted' && derived.sectors > 1) {
    toast({ kind: 'sector', color: c.color, title: c.sector, body: `${c.label} — ${c.blurb}. Every star in this sector can take another’s place in a sentence.` });
  }
  if (derived.litCount === 1) {
    if (hasLevels() && markHint('neighbors')) {
      later(() => toast({ kind: 'signal', title: 'Your first words are here', body: `The faint stars around you are among the most-used words in ${pack().english}. Tap each one to light it and hear it.` }), 3400);
    } else if (state.pack && markHint('neighbors')) {
      later(() => toast({ kind: 'signal', title: 'You are not alone', body: 'Faint stars around you are words that live next to yours in real sentences. Tap one to ignite it.' }), 3400);
    }
    return;
  }
  // Wait out the double-click window before moving the camera, so a second
  // click still lands on this star; and stay still while a sentence is being built.
  if (!quiet && document.body.classList.contains('live') && !app.drift.isOn()) {
    setTimeout(() => { if (!app.forge.isOpen() && !app.drift.isOn()) revealAround(id); }, 420);
  }
});

// After an ignition, pull the camera back just enough to show the newly
// discoverable neighbours, if they are off-screen.
function revealAround(id, { maxZ = space.cam.z, dur = 1300 } = {}) {
  const fresh = [...(derived.adj.get(id) || [])].filter((n) => derived.discoverable.has(n));
  if (!fresh.length || fresh.every((n) => space.onScreen(n))) return;
  space.fitIds([id, ...fresh], { maxZ: Math.min(maxZ, 1.3), dur });
}

on('moved', ({ id, newSector }) => {
  const w = state.words[id];
  const c = state.categories[w.cat];
  space.markLit(id);
  space.burst(id, newSector);
  if (newSector) {
    space.markNebula(c.id);
    toast({ kind: 'sector', color: c.color, title: c.sector, body: `${c.label} — ${c.blurb}.` });
  }
  space.focusWord(id, Math.max(space.cam.z, 0.9));
});

// If this device has no voice for the language you're learning, the browser
// quietly reads it with an English voice. Say so once, and show the fix.
async function checkVoice() {
  const p = pack();
  if (!p || p.id === 'en') return;
  await whenVoicesReady(2500);
  if (pack() !== p || voiceStatus(speechLang()) !== 'missing' || !markHint(`novoice:${p.id}`)) return;
  toast({
    kind: 'warn', title: `No ${p.english} voice on this device`, timeout: 15000,
    body: `Words are being read by an English voice, so they sound English. Adding ${aOrAn(p.english)} voice to your device fixes it.`,
    action: { label: 'Show me how', fn: () => app.panels.settings('voice') },
  });
}
on('reset', () => checkVoice());

// Piper: load the chosen voice in the background, and say once when it is ready (or can't load).
const piperSaid = new Set();
function warmPiper() {
  if (state.settings.voiceEngine === 'piper' && piperVoice()) preparePiper(piperVoice());
}
onPiperStatus((vid) => {
  if (state.settings.voiceEngine !== 'piper' || vid !== piperVoice()) return;
  const st = piperStatus(vid);
  if ((st.state === 'ready' || st.state === 'error') && !piperSaid.has(`${vid}:${st.state}`)) {
    piperSaid.add(`${vid}:${st.state}`);
    if (st.state === 'ready') toast({ kind: 'info', title: 'Piper voice ready', body: 'Words and sentences are now read by the natural voice.' });
    else toast({ kind: 'warn', title: 'Piper could not load', body: 'Using the device voice instead. Settings → Voice explains why.', action: { label: 'Open settings', fn: () => app.panels.settings('voice') } });
  }
});
setTimeout(warmPiper, 1500);
on('reset', () => setTimeout(warmPiper, 500));

on('settings', ({ key, value }) => {
  if (key === 'sound') { setSoundEnabled(value); updateSoundBtn(); }
});

// ---------------------------------------------------------------- levels
let levelPending = false;
on('levelup', ({ level, ids, newGalaxy }) => {
  const p = pack();
  const def = p.levels[level - 1];
  unlockAudio();
  space.arrive(ids);
  // crossing into a new galaxy is a long flight: zoom out first, then in
  if (newGalaxy) {
    space.flyTo(space.cam.x, space.cam.y, 0.06, 1400);
    setTimeout(() => space.fitIds(ids, { maxZ: 0.9, dur: 2600 }), 1500);
  } else setTimeout(() => space.fitIds(ids, { maxZ: 0.95, dur: 2200 }), 300);
  const names = ids.map((id) => state.words[id].text);
  if (newGalaxy) {
    toast({
      kind: 'level', title: `Galaxy ${newGalaxy.id} · ${newGalaxy.name}`, color: newGalaxy.color, timeout: 13000,
      body: `You have crossed into ${newGalaxy.id}. Level ${level}, ${def.name}: ${def.goal} ${ids.length} new stars are waiting here.`,
    });
    return;
  }
  toast({
    kind: 'level', title: `Level ${level} · ${def.name}`, timeout: 11000,
    body: h('div', {}, h('p', { class: 'toast-p' }, `${def.native} — ${def.goal}`),
      h('p', { class: 'toast-p dim' }, `${ids.length} new stars arrived: ${names.slice(0, 6).join(', ')}${names.length > 6 ? '…' : ''}`)),
  });
});
on('journey-complete', () => {
  toast({ kind: 'level', title: 'Every level complete', timeout: 11000, body: `You have the core of ${pack().english}. Keep forging, add your own words, and drift through what you know.` });
});

on('change', onChange);

function onChange() {
  const live = document.body.classList.contains('live');
  if (live) {
    updateHud();
    updateDock();
    updateMissionCard();
    const lp = levelProgress();
    if (lp?.done && !levelPending && !(lp.final && state.journeyDone)) {
      levelPending = true;
      setTimeout(() => { levelPending = false; levelUp(); }, 1500);
    }
  }
  const done = checkMissions();
  if (done.length) {
    persist();
    // the first mission completes itself the instant you begin — no fanfare needed
    done.filter((m) => m.id !== 'spark' && !hasLevels()).forEach((m, k) => setTimeout(() => {
      unlockAudio();
      toast({ kind: 'mission', title: m.title, body: nextMissionLine() });
    }, 400 + k * 900));
    updateMissionCard();
  }
  checkSightings();
  checkSky();
}

// ------------------------------------------------------------ landmarks
let skyReady = false;
function checkSky() {
  if (!state.pack || !document.body.classList.contains('live')) return;
  const got = checkLandmarks();
  // an older universe's first look, or a big jump, files them together instead of a fanfare for each
  const quiet = got.length > 2 || (!skyReady && got.length > 1);
  skyReady = true;
  if (!got.length) return;
  persist();
  got.forEach((m) => space.markLandmark(m.id));
  if (quiet) {
    later(() => toast({ kind: 'landmark', title: `${got.length} landmarks in your sky`, timeout: 9000,
      body: `Your progress so far left ${got.map((m) => m.name).slice(0, 3).join(', ')}${got.length > 3 ? '…' : ''} on your map.`,
      action: { label: 'See them', fn: () => app.log.show('missions') } }), 1800);
    return;
  }
  got.forEach((m, k) => later(() => {
    unlockAudio();
    toast({ kind: 'landmark', title: m.name, timeout: 10000, color: m.colors[0],
      body: `${m.what} — a ${KIND_NAME[m.kind]} now ${{ comet: 'crosses', nebula: 'glows in', planet: 'turns in' }[m.kind]} your sky.`,
      action: { label: 'Show me', fn: () => { space.markLandmark(m.id); space.focusLandmark(m.id); } } });
  }, 1600 + k * 1200));
}

function showLandmark(id) {
  const def = defOf(id);
  const p = state.landmarks?.[id];
  if (!def || !p) return;
  const when = new Date(p.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  toast({ kind: 'landmark', title: def.name, color: def.colors[0], timeout: 7000,
    body: `A ${KIND_NAME[def.kind]}, earned on ${when}: ${def.what.charAt(0).toLowerCase()}${def.what.slice(1)}.`,
    action: { label: 'All landmarks', fn: () => app.log.show('missions') } });
  space.focusLandmark(id, 1100);
}

function nextMissionLine() {
  const next = pendingMissions()[0];
  return next ? `Next: ${next.title}` : 'Every mission complete. The universe is yours.';
}

function checkSightings() {
  if (!state.pack || !document.body.classList.contains('live')) return;
  for (const bp of blueprints()) {
    if (state.sighted[bp.id]) continue;
    const r = resolveBlueprint(bp);
    if (!r) continue;
    state.sighted[bp.id] = Date.now();
    persist();
    later(() => toast({
      kind: 'sighting', title: bp.name, body: `“${sentenceText(r.tokens, state.words, r.end)}” — a pattern is forming in your sky.`,
      action: { label: 'Forge it', fn: () => app.forge.loadBlueprint(bp) }, timeout: 9000,
    }), 1200);
    break;
  }
}

// ------------------------------------------------------------------ HUD
const count = (o) => Object.keys(o).length;
const fmt = (n) => formatBig(Math.round(n));

function updateHud() {
  const lp = levelProgress();
  $('#statLevelWrap').hidden = !lp;
  if (lp) {
    $('#statLevel').textContent = lp.galaxy.id;
    $('#statLevelLabel').textContent = `level ${lp.level}`;
  }
  countUp($('#statStars'), derived.litCount, fmt);
  countUp($('#statSectors'), derived.sectors, fmt);
  countUp($('#statConst'), count(state.constellations), fmt);
  countUp($('#statReach'), derived.reach, fmt);
}

function updateSoundBtn() {
  const b = $('#btnSound');
  b.replaceChildren(icon(state.settings.sound ? 'chimes' : 'mute'));
  b.setAttribute('aria-pressed', String(!!state.settings.sound));
  b.title = state.settings.sound ? 'Chimes on' : 'Chimes off';
}

function updateMissionCard() {
  const el = $('#missionCard');
  // Toasts stack under the mission card; only measure it while it is shown,
  // so the column doesn't jump up and back down as the card appears.
  requestAnimationFrame(() => { if (el.offsetHeight) document.documentElement.style.setProperty('--mission-h', `${el.offsetHeight}px`); });
  const lp = levelProgress();
  if (lp && !(lp.final && state.journeyDone)) {
    const row = (label, v, n) => h('span', { class: 'goal' + (v >= n ? ' met' : '') },
      h('span', { class: 'goal-l' }, v >= n ? '✦ ' : '', label), h('span', { class: 'goal-n' }, `${Math.min(v, n)}/${n}`),
      h('span', { class: 'bar' }, h('i', { style: { width: `${Math.min(100, (v / n) * 100)}%` } })));
    fill(el,
      h('span', { class: 'kicker' }, `${pack().name} · ${lp.galaxy.id} · Level ${lp.level}/${lp.total}`),
      h('span', { class: 'mission-title' }, lp.def.name, h('span', { class: 'native' }, lp.def.native)),
      h('span', { class: 'mission-how' }, lp.def.goal),
      row('Light new stars', lp.lit, lp.needLit),
      row('Make sentences', lp.practice, lp.needPractice));
    return;
  }
  const next = pendingMissions()[0];
  if (!next) {
    fill(el, h('span', { class: 'kicker' }, '✦ Flight log complete'), h('span', { class: 'mission-title' }, 'Every mission done'));
    return;
  }
  const v = Math.min(next.target, next.value());
  fill(el, 
    h('span', { class: 'kicker' }, `Mission ${doneCount() + 1} of ${MISSIONS.length}`),
    h('span', { class: 'mission-title' }, next.title),
    h('span', { class: 'mission-how' }, next.how),
    next.target > 1 ? h('span', { class: 'bar' }, h('i', { style: { width: `${(v / next.target) * 100}%` } })) : null);
}

const UNLOCKS = {
  forge: {
    name: 'Forge', short: 'bind stars into sentences', title: 'The Forge is online', open: () => app.forge.open(),
    body: 'Double-click any star to drop it into a sentence. Then turn a word into a variable and watch one sentence become hundreds.',
    test: () => derived.litCount >= (state.pack ? 2 : 1) || state.forge.tokens.length > 0,
  },
  galaxy: {
    name: 'Galaxy', short: 'link sentences into paragraphs', title: 'Galaxies are online', open: () => app.galaxy.open(),
    body: 'Link sentences with bridge words — and, but, because — to build paragraphs.',
    test: () => count(state.constellations) >= 1 || (hasLevels() && state.level >= 2 && canGenerate()),
  },
  eclipse: {
    name: 'Eclipse', short: 'one word goes dark; find it', title: 'Eclipse is online', open: () => app.eclipse.start(),
    body: 'One word of your sentence goes dark. Listen, then find it. Practice that sticks.',
    test: () => app.eclipse.available(),
  },
  story: {
    name: 'Story', short: 'write your own story, with corrections', title: 'Story Studio is open', open: () => app.studio.open(),
    body: 'Write your own story, one sentence at a time. Each sentence is checked and corrected — verbs, agreement, word order — before it goes in.',
    test: () => app.studio.available(),
  },
  practice: {
    name: 'Practice', short: 'translate sentences, review fading stars', title: 'Practice is online', open: () => app.practice.open(),
    body: 'Build sentences from English prompts. Stars you have not used in a while dim — Review brings them back.',
    test: () => app.practice.available(),
  },
  drift: {
    name: 'Drift', short: 'fly through your sentences, read aloud', title: 'Drift is online', open: () => app.drift.start(),
    body: 'Autopilot: fly through fresh sentences and stories while they are read aloud.',
    test: () => count(state.constellations) >= 1 || (hasLevels() && state.level >= 2 && canGenerate()),
  },
};

function updateDock() {
  const fresh = [];
  for (const [key, u] of Object.entries(UNLOCKS)) {
    const btn = $(`#dock [data-action="${key}"]`);
    if (!state.hints[`unlock:${key}`] && u.test()) {
      markHint(`unlock:${key}`);
      btn.classList.add('fresh');
      fresh.push(u);
    }
    btn.hidden = !state.hints[`unlock:${key}`];
  }
  // One transmission per unlock moment, even when several tools come online together.
  if (fresh.length === 1) {
    const [u] = fresh;
    later(() => toast({ kind: 'signal', title: u.title, body: u.body, action: { label: 'Open', fn: u.open } }), 900);
  } else if (fresh.length > 1) {
    later(() => toast({
      kind: 'signal', title: 'New instruments online', timeout: 9000,
      body: h('ul', { class: 'toast-list' }, fresh.map((u) => h('li', {}, h('b', {}, u.name), ' — ', u.short))),
    }), 900);
  }
  updateDueBadge();
  requestAnimationFrame(updateInsets);
}

/** The Practice button shows how many stars are due for review. */
function updateDueBadge() {
  const btn = $('#dock [data-action="practice"]');
  if (!btn) return;
  const n = dueIds().length;
  let badge = btn.querySelector('.badge');
  if (!n) { badge?.remove(); btn.title = 'Practice: translate and review (P)'; return; }
  if (!badge) { badge = h('span', { class: 'badge' }); btn.querySelector('.ico').append(badge); }
  badge.textContent = n > 99 ? '99+' : String(n);
  btn.title = `Practice: ${n} star${n === 1 ? '' : 's'} due for review (P)`;
}
app.updateDueBadge = updateDueBadge;
setInterval(updateDueBadge, 60000);

// --------------------------------------------------------------- layout
function updateInsets() {
  const sheet = [$('#forge'), $('#galaxy')].find((el) => !el.hidden);
  const dock = $('#dock');
  const log = $('#log');
  const bottom = (sheet ? sheet.offsetHeight + 16 : 0) + (dock.hidden ? 0 : dock.offsetHeight + 20);
  const right = !log.hidden && window.innerWidth > 900 ? log.offsetWidth + 24 : 0;
  space.setInsets({ top: 70, bottom, right });
}
app.updateInsets = updateInsets;
app.onSheetChange = () => {
  requestAnimationFrame(updateInsets);
  trimToasts();
  $$('#dock [data-action]').forEach((b) => {
    const a = b.dataset.action;
    const on = (a === 'forge' && app.forge.isOpen()) || (a === 'galaxy' && app.galaxy.isOpen()) || (a === 'log' && app.log.isOpen());
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
};
if ('ResizeObserver' in window) {
  const ro = new ResizeObserver(() => updateInsets());
  [$('#forge'), $('#galaxy'), $('#log'), $('#dock')].forEach((el) => ro.observe(el));
}
window.addEventListener('resize', updateInsets);

// ----------------------------------------------------------------- dock
const ACTIONS = {
  add: () => app.panels.addWordDialog(),
  forge: () => app.forge.toggle(),
  galaxy: () => app.galaxy.toggle(),
  eclipse: () => app.eclipse.start(),
  practice: () => app.practice.open(),
  story: () => app.studio.open(),
  drift: () => app.drift.start(),
  log: () => app.log.toggle(),
  fit: () => space.fitAll(),
};
$('#dock').addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  unlockAudio();
  b.classList.remove('fresh');
  ACTIONS[b.dataset.action]?.();
});
$('#btnSound').addEventListener('click', () => {
  unlockAudio();
  state.settings.sound = !state.settings.sound;
  setSoundEnabled(state.settings.sound);
  persist();
  updateSoundBtn();
});
$('#btnSettings').addEventListener('click', () => app.panels.settings());
$$('.hud [data-open]').forEach((b) => b.addEventListener('click', () => app.log.show(b.dataset.open)));
$('#missionCard').addEventListener('click', () => app.log.show('missions'));
$('#statLevelWrap').addEventListener('click', () => app.log.show('missions'));

// ------------------------------------------------------------- keyboard
document.addEventListener('keydown', (e) => {
  const typing = e.target.closest?.('input, textarea, select');
  if (e.key === 'Escape') {
    if (typing) { e.target.blur(); return; }
    if (isPopoverOpen()) hidePopover();
    else if (isModalOpen()) closeModal();
    else if (app.drift.isOn()) app.drift.stop();
    else if (app.panels.cardOpen()) app.panels.closeStarCard();
    else if (app.forge.isOpen()) app.forge.close();
    else if (app.galaxy.isOpen()) app.galaxy.close();
    else if (app.log.isOpen()) app.log.close();
    return;
  }
  if (typing || e.metaKey || e.ctrlKey || e.altKey || isModalOpen() || !document.body.classList.contains('live')) return;
  if (app.drift.isOn()) { if (app.drift.key(e)) e.preventDefault(); return; }
  const unlocked = (k) => !!state.hints[`unlock:${k}`];
  const k = e.key.toLowerCase();
  if (k === 'f' && unlocked('forge')) app.forge.toggle();
  else if (k === 'g' && unlocked('galaxy')) app.galaxy.toggle();
  else if (k === 'e' && unlocked('eclipse')) app.eclipse.start();
  else if (k === 'p' && unlocked('practice')) app.practice.open();
  else if (k === 'o' && app.practice.available()) app.daily.open();
  else if (k === 'w' && unlocked('story')) app.studio.open();
  else if (k === 'd' && unlocked('drift')) app.drift.start();
  else if (k === 'l') app.log.toggle();
  else if (k === 'n') app.panels.addWordDialog();
  else if (k === '0') space.fitAll();
  else if (k === 's' && app.forge.isOpen()) app.forge.shuffle();
  else if (k === 'v' && app.forge.isOpen()) app.forge.speak();
  else if (k === 'r' && unlocked('forge')) app.forge.surprise();
  else if (k === 't' && unlocked('galaxy')) app.galaxy.writeStory();
  else return;
  e.preventDefault();
});

// ------------------------------------------------------------ auto-save
// Every change is saved to the browser at once and, when run.py serves the
// app, to data/universe.json a moment later. The HUD shows where it went.
const saveEl = $('#saveState');
let saveFade = null;
function showSaved(text, title) {
  saveEl.textContent = text;
  saveEl.title = title;
  saveEl.classList.add('on');
  clearTimeout(saveFade);
  saveFade = setTimeout(() => saveEl.classList.remove('on'), 2200);
}
on('saved', ({ browser }) => {
  if (fileSaving()) queueFileSave(exportUniverse());
  if (diskInfo()) queueDiskSave(exportUniverse());
  else if (fileSaving()) { /* the file reports when it's written */ }
  else if (browser) showSaved('saved', 'Saved in this browser. Run run.py to also save to a file.');
  else showSaved('not saved', 'This browser is blocking storage: export your universe from Settings to keep it.');
});
onDiskSave(({ ok, file }) => showSaved(ok ? 'saved to disk' : 'disk save failed',
  ok ? `Saved to ${file} at ${new Date().toLocaleTimeString()}` : 'The local server did not answer; your universe is still saved in this browser.'));
if (diskInfo()) queueDiskSave(exportUniverse());
onFileSave((s) => {
  if (!s || s.ok == null) return;
  showSaved(s.ok ? 'saved to file' : 'file save failed',
    s.ok ? `Saved to ${s.name} at ${new Date(s.lastSaved).toLocaleTimeString()}` : `Could not write ${s.name || 'the save file'}; your universe is still saved in this browser. Reconnect it in Settings → Universe.`);
});
if (fileSaving()) queueFileSave(exportUniverse());

/** Bring back the save file after a restart, when the browser asks first (needs a click). */
app.reconnectSaveFile = async () => {
  const data = await reconnect();
  if (!fileSaving()) { toast({ kind: 'warn', title: 'Save file not connected', body: 'The browser did not allow it. You can try again in Settings → Universe.' }); return false; }
  if (newer(data)) {
    importUniverse(data);
    app.onUniverseReplaced?.();
    toast({ kind: 'info', title: 'Loaded from your save file', body: `${saveFileInfo().name} was newer than this browser’s copy.` });
  } else {
    queueFileSave(exportUniverse());
    toast({ kind: 'info', title: 'Save file reconnected', body: `Every change is saved to ${saveFileInfo().name} again.` });
  }
  return true;
};

window.addEventListener('pagehide', () => { saveNow(); flushDiskNow(diskInfo() ? exportUniverse() : null); flushFileSave(fileSaving() ? exportUniverse() : null); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { saveNow(); flushFileSave(fileSaving() ? exportUniverse() : null); } });

// ---------------------------------------------------------------- start
function enterLive({ returning = false } = {}) {
  document.body.classList.add('live');
  checkVoice();
  $('#hud').hidden = false;
  $('#dock').hidden = false;
  $('#missionCard').hidden = false;
  space.setMode('live');
  updateSoundBtn();
  updateHud();
  updateDock();
  updateMissionCard();
  if (returning) {
    space.jumpTo(0, 0, 0.12);
    space.fitAll({ dur: 2400 });
    const lp = levelProgress();
    // after a language switch, Settings says its own welcome
    if (saveFileInfo()?.access === 'prompt') later(() => toast({
      kind: 'warn', title: 'Reconnect your save file', timeout: 15000,
      body: `The browser wants your OK before Lexicosmos saves to ${saveFileInfo().name} again.`,
      action: { label: 'Reconnect', fn: () => app.reconnectSaveFile() },
    }), 2600);
    if (!app.justSwitched) later(() => toast({
      kind: 'signal', title: 'Welcome back, traveller',
      body: `${derived.litCount} stars lit · ${formatBig(derived.reach)} sentences within reach. ${lp ? `${pack().name}, level ${lp.level}: ${lp.def.name}.` : nextMissionLine()}`,
    }), 1200);
  }
}

function begin({ askLanguage = true } = {}) {
  if (derived.litCount > 0) { enterLive({ returning: true }); return; }
  document.body.classList.remove('live');
  $('#hud').hidden = true;
  $('#dock').hidden = true;
  $('#missionCard').hidden = true;
  space.setMode('genesis');
  runGenesis((id) => {
    setTimeout(() => enterLive(), 900);
    // after the fly-in, drift back so the first neighbours come into view
    setTimeout(() => {
      if (hasLevels()) space.fitIds([id, ...derived.discoverable], { maxZ: 1.0, dur: 2200 });
      else revealAround(id, { maxZ: 1.0, dur: 2200 });
    }, 3300);
  }, { askLanguage });
}

// Development aid: open with ?debug to inspect the universe from the console.
if (new URLSearchParams(location.search).has('debug')) {
  window.lexicosmos = { app, derived, commit, get state() { return state; } };
}

app.onUniverseReplaced = () => {
  // notices from the universe you just left don't belong in this one
  $('#toasts')?.replaceChildren();
  universeGen++;
  skyReady = false;
  app.justSwitched = true;
  setTimeout(() => { app.justSwitched = false; }, 4000);
  app.forge.close();
  app.galaxy.close();
  app.log.close();
  app.panels.closeStarCard();
  if (app.drift.isOn()) app.drift.stop();
  begin({ askLanguage: false });
};

begin();
