// Star card, word dialogs, sector classification, and settings.

import {
  state, derived, on, updateWord, deleteWord, addWord, addCategory, setSetting,
  resetUniverse, exportUniverse, importUniverse, findWord, pack, commit, universes, switchUniverse,
} from './store.js';
import { PACKS, PACK_ORDER } from './packs/index.js';
import { GALAXIES } from './seed.js';
import { app, h, fill, $, icon, openModal, closeModal, toast } from './ui.js';
import { PIPER_VOICES, piperStatus, preparePiper, onPiperStatus, storedVoices, removePiperVoice, piperLocal } from './piper.js';
import { diskInfo } from './disk.js';
import { fileSaveSupported, saveFileInfo, chooseSaveFile, openSaveFile, unlinkSaveFile, onFileSave } from './savefile.js';
import { installed, canInstall, promptInstall, isOfflineReady, isIOS, onPwaChange } from './pwa.js';
import { dueLabel, brightness } from './memory.js';
import { startPlacement } from './placement.js';
import { speak, getVoices, speechSupported, setSoundEnabled, voiceFor, voiceStatus, onVoicesChanged } from './sfx.js';

export const TIERS = [
  { name: 'Spark', min: 0 },
  { name: 'Flame', min: 5 },
  { name: 'Star', min: 15 },
  { name: 'Giant', min: 30 },
  { name: 'Supernova', min: 50 },
];

export function mastery(seen = 0) {
  let i = TIERS.length - 1;
  while (i > 0 && seen < TIERS[i].min) i--;
  const next = TIERS[i + 1];
  const pct = next ? ((seen - TIERS[i].min) / (next.min - TIERS[i].min)) * 100 : 100;
  return { ...TIERS[i], tier: i, next: next?.min ?? null, pct: Math.max(4, Math.min(100, pct)) };
}

/** Speech always follows the language being learned, whatever was saved before. */
export const speechLang = () => pack()?.voice || state.settings.lang || '';
/** The Piper voice chosen for the current language (or its default). */
export const piperVoice = () => {
  const list = PIPER_VOICES[state.pack] || [];
  const chosen = state.settings.piperVoices?.[state.pack];
  return list.find((v) => v.id === chosen)?.id || list[0]?.id || null;
};
export const speechOpts = () => ({
  rate: state.settings.rate, voiceURI: state.settings.voiceURI, lang: speechLang(),
  engine: state.settings.voiceEngine || 'device', piperVoice: piperVoice(),
});

// ------------------------------------------------------------- voice help
export const aOrAn = (word) => (/^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`);
function platform() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Windows/.test(ua)) return 'windows';
  if (/Macintosh|Mac OS X/.test(ua)) return 'mac';
  return 'other';
}
const STEPS = {
  ios: (L) => `iPhone / iPad: Settings → Accessibility → Spoken Content → Voices → ${L} → download a voice.`,
  android: (L) => `Android: Settings → search “text-to-speech” → tap the gear next to the preferred engine → Install voice data → ${L}.`,
  windows: (L) => `Windows: Settings → Time & language → Speech → Add voices → ${L}. Chrome and Edge also include online ${L} voices.`,
  mac: (L) => `Mac: System Settings → Accessibility → Spoken Content → System voice → Manage Voices… → ${L}.`,
  other: (L) => `Install ${aOrAn(L)} voice for your system’s text-to-speech, or open this page in Chrome, which includes online ${L} voices.`,
};
/** Steps to add a voice, with this device's steps first. */
export function installSteps(L) {
  const mine = platform();
  return h('div', { class: 'install' },
    h('p', { class: 'install-mine' }, STEPS[mine](L), ' Then reload this page.'),
    h('details', {}, h('summary', {}, 'Steps for other devices'),
      h('ul', {}, Object.keys(STEPS).filter((k) => k !== mine && k !== 'other').map((k) => h('li', {}, STEPS[k](L))))));
}

/** Device voice or Piper, and Piper's voice, download state and storage. */
function engineSection() {
  const wrap = h('div', { class: 'stack engine' });
  let localMode = false;
  piperLocal().then((l) => { localMode = !!l; });
  let statusEl = null;
  const statusLine = (vid) => {
    const st = piperStatus(vid);
    const v = (PIPER_VOICES[state.pack] || []).find((x) => x.id === vid);
    if (st.state === 'ready') return h('p', { class: 'voice-status ok' }, `✓ ${v?.name} is ready and stored on this device.`);
    if (st.state === 'loading') {
      const pct = Math.round((st.progress || 0) * 100);
      return h('div', { class: 'voice-status note' }, h('span', {}, pct ? `Downloading ${v?.name}… ${pct}%` : `Loading ${v?.name}…`),
        h('span', { class: 'bar' }, h('i', { style: { width: `${pct}%` } })),
        h('small', {}, 'The device voice speaks until it is ready.'));
    }
    if (st.state === 'error') {
      return h('div', { class: 'voice-status warn' }, h('b', {}, 'Piper could not load here'),
        h('p', {}, localMode
          ? `The voice file could not be downloaded. run.py fetches it once from huggingface.co: check your internet connection, or run "python3 run.py --voices ${vid}". Until then the device voice speaks.`
          : 'It needs internet access to huggingface.co (the voices) and two script CDNs. The Claude preview blocks these; run the app with run.py or from GitHub Pages. Until then the device voice speaks.'),
        h('small', {}, st.error));
    }
    return h('p', { class: 'voice-status note' }, `${v?.name} downloads the first time it speaks (${v?.note.split(' · ').pop()}), then works offline. You can download it now.`);
  };
  const draw = async () => {
    const engine = state.settings.voiceEngine || 'device';
    const list = PIPER_VOICES[state.pack] || [];
    const vid = piperVoice();
    const stored = engine === 'piper' && list.length ? await storedVoices() : [];
    const loc = await piperLocal();
    const st = vid ? piperStatus(vid) : { state: 'idle' };
    const radio = (val, title, desc, disabled = false) => h('label', { class: `engine-opt${engine === val ? ' active' : ''}${disabled ? ' disabled' : ''}` },
      h('input', { type: 'radio', name: 'voice-engine', value: val, checked: engine === val, disabled, onchange: () => {
        setSetting('voiceEngine', val);
        if (val === 'piper' && vid) preparePiper(vid);
        draw();
      } }),
      h('span', { class: 'engine-text' }, h('b', {}, title), h('small', {}, desc)));
    statusEl = vid ? statusLine(vid) : null;
    fill(wrap,
      h('div', { class: 'engine-opts', role: 'radiogroup', 'aria-label': 'Voice engine' },
        radio('device', 'Device voice', 'Built into your phone or browser. Instant; quality depends on the device.'),
        radio('piper', 'Piper — natural voice', list.length
          ? 'Open-source neural voice that runs inside this browser. Downloads once, then works offline.'
          : 'Available for Italian and Spanish.', !list.length)),
      engine === 'piper' && list.length ? [
        h('label', { class: 'field', for: 'piper-voice' }, h('span', { class: 'field-label' }, `${pack()?.english} Piper voice`),
          h('select', { class: 'select', id: 'piper-voice', onchange: (e) => {
            setSetting('piperVoices', { ...(state.settings.piperVoices || {}), [state.pack]: e.target.value });
            preparePiper(e.target.value);
            draw();
          } }, list.map((v) => h('option', { value: v.id, selected: v.id === vid }, `${v.name} — ${v.note}`)))),
        statusEl,
        h('div', { class: 'row wrap' },
          st.state === 'idle' || st.state === 'error' ? h('button', { class: 'btn small', onclick: () => { preparePiper(vid); draw(); } }, icon('download', 16), st.state === 'error' ? 'Try again' : 'Download now') : null,
          stored.includes(vid) && !loc ? h('button', { class: 'btn small ghost danger', onclick: async () => { await removePiperVoice(vid); draw(); } }, icon('trash', 16), 'Remove from this device') : null),
        loc ? h('p', { class: 'lede dim' }, `Running locally: voices are kept in local/piper/voices/ (${stored.length ? `on disk: ${stored.map((id) => (list.find((v) => v.id === id) || { name: id }).name).join(', ')}` : 'none yet'}). Others download there when you pick them.`) : null,
      ] : null);
  };
  draw();
  onPiperStatus((vid) => {
    if (!wrap.isConnected || vid !== piperVoice() || state.settings.voiceEngine !== 'piper') return;
    const st = piperStatus(vid);
    // progress only refreshes the status line, so an open dropdown isn't disturbed
    if (st.state === 'loading' && statusEl?.isConnected) { const next = statusLine(vid); statusEl.replaceWith(next); statusEl = next; } else draw();
  });
  return wrap;
}

/** Which voice reads the language you're learning, and how to fix it if none can. */
function voiceSection() {
  const wrap = h('div', { class: 'stack voice-section' });
  const draw = () => {
    const lang = speechLang();
    const base = lang.split('-')[0].toLowerCase();
    const L = pack()?.english || 'that language';
    const status = voiceStatus(lang);
    const auto = voiceFor(lang, '');
    const current = voiceFor(lang, state.settings.voiceURI);
    const list = getVoices()
      .filter((v) => !base || v.lang.replace(/_/g, '-').toLowerCase().split('-')[0] === base)
      .sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
    const chosen = list.find((v) => v.voiceURI === state.settings.voiceURI);
    const sel = h('select', { class: 'select', id: 'voice-select', onchange: (e) => { setSetting('voiceURI', e.target.value); draw(); } },
      h('option', { value: '' }, base ? (auto ? `Automatic — ${auto.name}` : 'Automatic') : 'Browser default'),
      list.map((v) => h('option', { value: v.voiceURI, selected: v === chosen }, `${v.name} — ${v.lang}`)));
    fill(wrap,
      status === 'ok' && base && current
        ? h('p', { class: 'voice-status ok' }, `✓ ${L} is read by “${current.name}” (${current.lang}).`) : null,
      status === 'missing'
        ? h('div', { class: 'voice-status warn' },
          h('b', {}, `No ${L} voice on this device`),
          h('p', {}, `Until you add one, your browser reads ${L} with an English voice, so the pronunciation is wrong. To add one:`),
          installSteps(L)) : null,
      status === 'unknown' && base
        ? h('div', { class: 'voice-status note' },
          h('p', {}, `This browser didn’t say which voices it has. If ${L} still sounds English, add ${aOrAn(L)} voice to your device, or open the page in your phone’s or computer’s browser:`),
          installSteps(L)) : null,
      list.length
        ? h('label', { class: 'field', for: 'voice-select' }, h('span', { class: 'field-label' }, base ? `${L} voices on this device` : 'Speaking voice'), sel) : null);
  };
  draw();
  onVoicesChanged(() => { if (wrap.isConnected) draw(); });
  return wrap;
}

let cardId = null;
const card = () => $('#starCard');

export function initPanels() {
  app.panels = { openStarCard, closeStarCard, addWordDialog, classify, editWordDialog, settings, cardOpen: () => cardId };
  on('change', () => {
    if (!cardId) return;
    if (card().contains(document.activeElement) && document.activeElement.matches('input, textarea')) return;
    renderCard();
  });
}

// ------------------------------------------------------------- star card
export function openStarCard(id) {
  if (!state.words[id]) return;
  cardId = id;
  app.space?.setSelected(id);
  renderCard();
  card().hidden = false;
  card().classList.remove('in');
  void card().offsetWidth;
  card().classList.add('in');
}

export function closeStarCard() {
  if (!cardId) return;
  cardId = null;
  app.space?.setSelected(null);
  card().hidden = true;
}

function renderCard() {
  const w = state.words[cardId];
  if (!w) { closeStarCard(); return; }
  const c = state.categories[w.cat] || state.categories.uncharted;
  const m = mastery(w.seen);
  const neighbors = [...(derived.adj.get(w.id) || [])]
    .map((id) => state.words[id])
    .filter((n) => n && (n.lit || derived.discoverable.has(n.id)))
    .sort((a, b) => Number(b.lit) - Number(a.lit) || a.order - b.order)
    .slice(0, 14);
  let noteTimer = null;
  const note = h('textarea', {
    class: 'note-input', rows: 2, maxlength: 200, placeholder: 'Write the meaning in your own language…',
    oninput: (e) => { clearTimeout(noteTimer); const v = e.target.value; noteTimer = setTimeout(() => updateWord(w.id, { note: v }), 350); },
    onblur: (e) => { clearTimeout(noteTimer); if (e.target.value !== w.note) updateWord(w.id, { note: e.target.value }); },
  });
  note.value = w.note || '';

  card().style.setProperty('--c', c.color);
  fill(card(), 
    h('div', { class: 'card-top' },
      h('span', { class: 'sector-pill' }, h('i'), h('b', {}, c.label), h('span', {}, c.sector)),
      h('button', { class: 'icon-btn', 'aria-label': 'Close star card', onclick: closeStarCard }, icon('close'))),
    h('div', { class: 'card-word' },
      h('span', { class: 'card-text' }, w.text),
      h('button', { class: 'icon-btn speak-btn', 'aria-label': `Say “${w.text}”`, onclick: () => speak(w.text, speechOpts()) }, icon('speak', 20))),
    w.gloss ? h('div', { class: 'card-gloss' }, w.forms ? `to ${w.gloss}` : w.gloss,
      w.lvl ? h('span', { class: 'lvl-badge' }, `${GALAXIES[w.gal || 0].id} · level ${w.lvl}`) : null) : null,
    w.tense ? h('p', { class: 'tense-note' }, `Puts its clause in the ${pack()?.tenseNames?.[w.tense] || w.tense}.`) : null,
    w.forms ? conjugation(w) : null,
    w.agr ? h('div', { class: 'forms-row agr-row' },
      ...[['m', 0], ['f', 1], ['m pl', 2], ['f pl', 3]].map(([l, k]) => h('span', {}, h('small', {}, l), ' ', w.agr[k]))) : null,
    w.cat === 'thing' && w.gender ? h('p', { class: 'tense-note' }, `${w.gender === 'f' ? 'Feminine' : 'Masculine'}${w.plural ? ' plural' : ''} noun — describing words after it take the ${w.gender === 'f' ? 'feminine' : 'masculine'}${w.plural ? ' plural' : ''} form.`) : null,
    !w.agr && w.num && w.num[0] !== w.num[1] ? h('div', { class: 'forms-row' },
      h('span', {}, h('small', {}, 'one'), ' ', w.num[0]), h('span', {}, h('small', {}, 'many'), ' ', w.num[1])) : null,
    h('div', { class: 'mastery', title: m.next ? `${m.next - w.seen} more encounters to the next tier` : 'Fully mastered' },
      h('span', { class: 'mastery-name' }, `✦ ${m.name}`),
      h('span', { class: 'bar' }, h('i', { style: { width: `${m.pct}%` } })),
      h('span', { class: 'mastery-n' }, `met ${w.seen}×`)),
    w.lit && !w.character ? h('div', { class: `due-row${brightness(w) < 1 ? ' overdue' : ''}` },
      h('span', {}, `◐ ${dueLabel(w)}`),
      brightness(w) < 1 && app.practice?.available() ? h('button', { class: 'btn small ghost', onclick: () => { closeStarCard(); app.practice.open('review'); } }, 'Review now') : null) : null,
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Meaning / note'), note),
    neighbors.length ? h('div', { class: 'card-links' },
      h('div', { class: 'field-label' }, 'Linked stars'),
      h('div', { class: 'mini-chips' }, neighbors.map((n) => h('button', {
        class: 'mini-chip' + (n.lit ? '' : ' unlit'),
        style: { '--c': state.categories[n.cat]?.color || '#999' },
        title: n.lit ? `Go to “${n.text}”` : `Ignite “${n.text}”`,
        onclick: () => {
          if (n.lit) { app.space.focusWord(n.id); openStarCard(n.id); }
          else app.igniteFromMap(n.id);
        },
      }, n.lit ? null : h('span', { class: 'spark' }, '✧'), n.text)))) : null,
    h('div', { class: 'card-actions' },
      h('button', { class: 'btn primary', title: 'Tip: double-click a star on the map to add it in one go', onclick: () => app.forge.addWord(w.id) }, icon('plus', 16), 'Add to sentence'),
      w.cat === 'uncharted' ? h('button', { class: 'btn', onclick: () => classify([w.id]) }, 'Give it a sector') : null,
      !w.seed ? h('button', { class: 'btn ghost', onclick: () => editWordDialog(w.id) }, icon('edit', 16), 'Edit') : null));
}

// Every tense the verb knows; tap a form to hear it.
let conjTense = 'pres';
function conjugation(w) {
  const persons = pack()?.persons || ['1st', '2nd', '3rd', '1st pl.', '2nd pl.', '3rd pl.'];
  const names = pack()?.tenseNames || { pres: 'present' };
  const tenses = ['pres', ...['past', 'imp', 'fut'].filter((t) => w.tenses?.[t])];
  if (!tenses.includes(conjTense)) conjTense = 'pres';
  const table = conjTense === 'pres' ? w.forms : w.tenses[conjTense];
  const wrap = h('div', { class: 'conj' });
  const draw = () => fill(wrap,
    tenses.length > 1
      ? h('div', { class: 'tense-tabs', role: 'tablist' }, tenses.map((t) => h('button', {
        class: 'tense-tab' + (t === conjTense ? ' active' : ''), role: 'tab', 'aria-selected': String(t === conjTense),
        onclick: () => { conjTense = t; wrap.replaceWith(conjugation(w)); },
      }, names[t] || t)))
      : h('div', { class: 'field-label' }, 'Present tense — changes with the subject'),
    h('div', { class: 'conj-grid' }, table.map((f, i) => h('button', {
      class: 'conj-cell', title: `Say “${persons[i].split(' / ')[0]} ${f}”`,
      onclick: () => speak(`${persons[i].split(' / ')[0]} ${f}`, speechOpts()),
    }, h('small', {}, persons[i]), h('b', {}, f)))));
  draw();
  return wrap;
}

// ---------------------------------------------------------- sector picker
function sectorPicker(selected, onPick, { allowNew = true, includeUncharted = false } = {}) {
  const wrap = h('div', { class: 'sector-grid', role: 'radiogroup', 'aria-label': 'Sector' });
  const cats = Object.values(state.categories)
    .filter((c) => includeUncharted || c.id !== 'uncharted')
    .sort((a, b) => a.order - b.order);
  let current = selected;
  const draw = () => {
    fill(wrap, 
      ...cats.map((c) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': String(current === c.id),
        class: 'sector-opt' + (current === c.id ? ' active' : ''), style: { '--c': c.color },
        onclick: () => { current = c.id; draw(); onPick(c.id); },
      }, h('i'), h('b', {}, c.label), h('span', {}, c.blurb))),
      allowNew ? h('button', {
        type: 'button', class: 'sector-opt new',
        onclick: () => {
          const input = h('input', { class: 'text-input', placeholder: 'Sector name, e.g. FOOD', maxlength: 16 });
          const row = h('form', { class: 'new-sector', onsubmit: (e) => {
            e.preventDefault();
            const id = addCategory(input.value);
            if (!id) return;
            cats.push(state.categories[id]);
            current = id;
            draw();
            onPick(id);
          } }, input, h('button', { class: 'btn small', type: 'submit' }, 'Create'));
          wrap.append(row);
          input.focus();
        },
      }, h('i', { class: 'plus' }, '+'), h('b', {}, 'NEW SECTOR'), h('span', {}, 'chart your own')) : null);
  };
  draw();
  return wrap;
}

// ----------------------------------------------------------- add a word
export function addWordDialog({ text = '' } = {}) {
  let cat = state.pack ? 'thing' : null;
  const input = h('input', { class: 'text-input big', placeholder: 'A word or short phrase', maxlength: 40, value: text, autofocus: true });
  const note = h('input', { class: 'text-input', placeholder: 'Meaning in your language (optional)', maxlength: 200 });
  const status = h('p', { class: 'form-status', 'aria-live': 'polite' });
  const picker = sectorPicker(cat, (id) => { cat = id; });
  const submit = () => {
    const t = input.value.trim();
    if (!t) { status.textContent = 'Type a word first.'; input.focus(); return; }
    const existing = findWord(t);
    if (existing?.lit) {
      closeModal();
      app.space.focusWord(existing.id);
      openStarCard(existing.id);
      toast({ kind: 'info', title: `“${existing.text}” already shines`, body: `It lives in the ${state.categories[existing.cat].sector}.` });
      return;
    }
    if (existing) {
      closeModal();
      app.igniteFromMap(existing.id);
      app.space.focusWord(existing.id, 1.2);
      return;
    }
    const w = addWord({ text: t, cat: cat || 'uncharted', note: note.value });
    closeModal();
    if (w) { app.space.focusWord(w.id, 1.2); setTimeout(() => openStarCard(w.id), 500); }
  };
  openModal({
    kicker: 'New star',
    title: 'Ignite a word',
    body: h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); submit(); } },
      input,
      h('div', { class: 'field-label' }, 'Which sector does it orbit? Words in the same sector can replace each other.'),
      picker, note, status,
      h('button', { type: 'submit', class: 'hidden-submit', tabindex: '-1' })),
    footer: [h('button', { class: 'btn ghost', onclick: closeModal }, 'Cancel'), h('button', { class: 'btn primary', onclick: submit }, icon('spark', 16), 'Ignite')],
  });
}

// --------------------------------------------- classify new (typed) words
const queue = [];
let classifying = false;
export function classify(ids) {
  for (const id of ids) if (!queue.includes(id)) queue.push(id);
  if (!classifying) nextClassify();
}
function nextClassify() {
  const id = queue.shift();
  const w = id && state.words[id];
  if (!w) { classifying = false; return; }
  classifying = true;
  let picked = false;
  openModal({
    kicker: `New star · ${queue.length ? `${queue.length + 1} to chart` : 'uncharted'}`,
    title: `“${w.text}”`,
    body: h('div', { class: 'stack' },
      h('p', { class: 'lede' }, 'This word isn’t on the star map yet. Which sector does it belong to? That decides which words it can swap with.'),
      sectorPicker(null, (cat) => {
        picked = true;
        updateWord(id, { cat });
        app.space.burst(id);
        setTimeout(closeModal, 220);
      })),
    footer: [h('button', { class: 'btn ghost', onclick: closeModal }, 'Leave uncharted')],
    onClose: () => { void picked; setTimeout(nextClassify, 120); },
  });
}

// ------------------------------------------------------------ edit word
export function editWordDialog(id) {
  const w = state.words[id];
  if (!w || w.seed) return;
  let cat = w.cat;
  const input = h('input', { class: 'text-input big', maxlength: 40, value: w.text });
  const note = h('input', { class: 'text-input', placeholder: 'Meaning in your language', maxlength: 200, value: w.note || '' });
  const status = h('p', { class: 'form-status', 'aria-live': 'polite' });
  let confirmDel = false;
  const delBtn = h('button', { class: 'btn danger ghost', onclick: () => {
    if (!confirmDel) { confirmDel = true; delBtn.lastChild.textContent = 'Click again to delete'; return; }
    deleteWord(id);
    closeModal();
    closeStarCard();
    toast({ kind: 'info', title: `“${w.text}” faded from the sky` });
  } }, icon('trash', 16), h('span', {}, 'Delete star'));
  const save = () => {
    const t = input.value.trim();
    const clash = findWord(t);
    if (!t) { status.textContent = 'A star needs a name.'; return; }
    if (clash && clash.id !== id) { status.textContent = `“${clash.text}” already exists.`; return; }
    updateWord(id, { text: t, note: note.value, cat });
    closeModal();
    app.space.focusWord(id);
  };
  openModal({
    kicker: 'Edit star',
    title: w.text,
    body: h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); save(); } },
      input, sectorPicker(cat, (c) => { cat = c; }, { includeUncharted: true }), note, status,
      h('button', { type: 'submit', class: 'hidden-submit', tabindex: '-1' })),
    footer: [delBtn, h('span', { class: 'grow' }), h('button', { class: 'btn ghost', onclick: closeModal }, 'Cancel'), h('button', { class: 'btn primary', onclick: save }, 'Save')],
  });
}

// ------------------------------------------------------------- settings
function toggle(label, desc, value, onChange) {
  const input = h('input', { type: 'checkbox', checked: !!value, onchange: (e) => onChange(e.target.checked) });
  return h('label', { class: 'toggle' }, input, h('span', { class: 'switch' }), h('span', { class: 'toggle-text' }, h('b', {}, label), desc && h('small', {}, desc)));
}

// ------------------------------------------------------------ languages
const ago = (t) => {
  if (!t) return '';
  const d = (Date.now() - t) / 864e5;
  return d < 1 / 24 ? 'just now' : d < 1 ? `${Math.round(d * 24)} h ago` : d < 2 ? 'yesterday' : `${Math.round(d)} days ago`;
};

/** Every language with its own universe: switch without losing anything. */
function languagesSection() {
  const all = universes();
  const row = (id, name) => {
    const u = all[id || 'empty'];
    const status = !u ? 'Not started yet'
      : `${u.cefr ? `${u.cefr} · level ${u.level} · ` : ''}${u.lit} star${u.lit === 1 ? '' : 's'}${u.current ? '' : ` · last here ${ago(u.at)}`}`;
    return h('li', { class: `lang-row${u?.current ? ' current' : ''}` },
      h('div', { class: 'lang-main' }, h('b', {}, name), h('small', {}, u?.current ? `You're here · ${status}` : status)),
      u?.current ? h('span', { class: 'pill' }, 'Current')
        : h('button', { class: `btn small${u ? ' primary' : ''}`, onclick: () => switchTo(id, name, !!u) }, u ? 'Switch' : 'Start'));
  };
  return h('section', { class: 'set-group', id: 'set-langs' },
    h('h3', {}, 'Languages'),
    h('p', { class: 'lede' }, 'Each language keeps its own universe — stars, level, reviews, progress, stories. Switching saves where you are and brings the other one back exactly where you left it.'),
    h('ul', { class: 'lang-list' }, PACK_ORDER.map((id) => row(id, `${PACKS[id].name}${PACKS[id].english && PACKS[id].name !== PACKS[id].english ? ` · ${PACKS[id].english}` : ''}`)), row(null, 'Empty universe · any language')));
}

function switchTo(id, name, saved) {
  const left = state.pack ? PACKS[state.pack].name : 'your universe';
  const result = switchUniverse(id || 'empty');
  if (!result) return;
  closeModal();
  app.onUniverseReplaced?.();
  const u = universes()[id || 'empty'];
  setTimeout(() => toast({
    kind: 'lang', timeout: 9000,
    title: result === 'restored' ? `Welcome back to ${name.split(' · ')[0]}` : `Starting ${name.split(' · ')[0]}`,
    body: result === 'restored'
      ? `${u?.cefr ? `${u.cefr} · level ${u.level}, ` : ''}${u?.lit || 0} stars — just as you left it. ${left} is saved; switch back any time in Settings → Languages.`
      : `${left} is saved exactly as it is; switch back any time in Settings → Languages.`,
  }), 900);
}

/** Which form describing words take when the subject is you (io, tu, noi / yo, tú, usted). */
function genderSection() {
  const p = pack();
  if (!p || p.id === 'en' || p.id === 'de') return null; // German feelings don't change
  const ex = { es: ['cansado', 'cansada'], fr: ['fatigué', 'fatiguée'] }[p.id] || ['stanco', 'stanca'];
  const me = { es: 'Yo estoy', fr: 'Je suis' }[p.id] || 'Io sono';
  const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Your grammatical gender' });
  const draw = () => fill(seg, [['m', `Masculine — ${me} ${ex[0]}`], ['f', `Feminine — ${me} ${ex[1]}`]].map(([v, label]) => {
    const on = (state.settings.selfGender || 'm') === v;
    return h('button', { class: `tense-tab${on ? ' active' : ''}`, role: 'radio', 'aria-checked': String(on), onclick: () => { setSetting('selfGender', v); commit(); draw(); } }, label);
  }));
  draw();
  return h('section', { class: 'set-group', id: 'set-gender', style: { '--c': 'var(--accent)' } },
    h('h3', {}, 'Agreement'),
    h('p', { class: 'lede' }, 'Describing words agree with who they describe. For “I”, “you” and “we”, which form should sentences use?'),
    seg);
}

/** Install as an app + offline status. Updates itself when the browser's install prompt arrives. */
function appSection() {
  const body = h('div', { class: 'stack tight' });
  const draw = () => {
    const offline = isOfflineReady()
      ? h('p', { class: 'voice-status ok' }, '✓ Works offline: the app is stored on this device, so it opens without internet. (Piper voices work offline once downloaded.)')
      : h('p', { class: 'lede' }, 'Offline use needs the app served from run.py or a web server (https or localhost).');
    let install;
    if (installed()) install = h('p', { class: 'voice-status ok' }, '✓ Running as an installed app.');
    else if (canInstall()) {
      install = h('button', { class: 'btn primary', onclick: async () => { if (await promptInstall()) toast({ kind: 'info', title: 'Lexicosmos installed', body: 'Open it from your home screen or app list.' }); } }, icon('download', 16), 'Install Lexicosmos');
    } else if (isIOS()) install = h('p', { class: 'lede' }, 'On iPhone or iPad: tap Share, then “Add to Home Screen”.');
    else install = h('p', { class: 'lede' }, 'To install: use your browser’s menu → “Install app” / “Add to Home screen” (Chrome, Edge, Android). In Safari on a Mac: File → Add to Dock.');
    fill(body, h('p', { class: 'lede' }, 'Install Lexicosmos to open it like an app — full screen, from your home screen or dock.'), install, offline);
  };
  draw();
  const off = onPwaChange(() => { if (!body.isConnected) { off(); return; } draw(); });
  return h('section', { class: 'set-group', id: 'set-app' }, h('h3', {}, 'App'), body);
}

/** Auto-save to a file on your computer: pick it once, every change is written there. */
function saveFileSection() {
  const el = h('div', { class: 'savefile' });
  const status = h('span', { class: 'form-status', 'aria-live': 'polite' });
  const say = (text) => { status.textContent = text || ''; };
  const replaced = (name) => {
    closeModal();
    app.onUniverseReplaced?.();
    toast({ kind: 'info', title: 'Universe loaded', body: `From ${name}. Every change is now saved there too.` });
  };
  const render = () => {
    const f = saveFileInfo();
    const when = f?.lastSaved ? ` Last saved ${new Date(f.lastSaved).toLocaleTimeString()}.` : '';
    fill(el,
      h('div', { class: 'field-label' }, 'Save file on this computer'),
      diskInfo() ? h('p', { class: 'voice-status ok' }, `✓ run.py is saving every change to ${diskInfo().file}, with backups in data/backups/.`) : null,
      !fileSaveSupported()
        ? h('p', { class: 'lede' }, diskInfo()
          ? 'Your progress is safe on disk. Export below makes a copy to move elsewhere.'
          : 'This browser can’t keep a file up to date by itself (Chrome and Edge on a computer can). Your progress is saved in the browser — use Export below for a file, or run the app with run.py to save to data/universe.json automatically.')
        : f?.access === 'granted'
          ? [h('p', { class: 'voice-status ok' }, `✓ Auto-saving every change to ${f.name}.${when}`),
            h('p', { class: 'lede dim' }, 'Every language you learn is in this one file. To carry on elsewhere, open the same file there with “Open a save file…”.')]
          : f
            ? h('p', { class: 'voice-status' }, `${f.name} is linked, but the browser needs your OK to keep saving to it.`)
            : h('p', { class: 'lede' }, 'Pick a file once and every change is saved to it automatically — your progress then lives on your computer, not just in this browser. Your other languages go in the same file.'),
      fileSaveSupported() ? h('div', { class: 'row wrap' },
        f && f.access !== 'granted' ? h('button', { class: 'btn primary', onclick: async () => { if (await app.reconnectSaveFile?.()) render(); } }, icon('download', 16), `Reconnect ${f.name}`) : null,
        !f ? h('button', { class: 'btn primary', onclick: async () => {
          say('');
          const r = await chooseSaveFile(exportUniverse());
          if (r.ok) { render(); toast({ kind: 'info', title: 'Auto-save to file is on', body: `Every change now goes to ${r.name}.` }); } else if (r.error) say(r.error);
        } }, icon('download', 16), 'Choose a save file…') : null,
        h('button', { class: f ? 'btn' : 'btn', onclick: async () => {
          say('');
          const r = await openSaveFile();
          if (!r.ok) { if (r.error) say(r.error); return; }
          if (r.data) {
            try { importUniverse(r.data); replaced(r.name); } catch (err) { say(err.message); }
          } else { render(); }
        } }, icon('upload', 16), 'Open a save file…'),
        f ? h('button', { class: 'btn ghost', onclick: async () => {
          say('');
          const r = await chooseSaveFile(exportUniverse());
          if (r.ok) render(); else if (r.error) say(r.error);
        } }, 'Save to another file…') : null,
        f ? h('button', { class: 'btn ghost', onclick: async () => { await unlinkSaveFile(); render(); } }, 'Stop saving to it') : null,
        status) : null);
  };
  render();
  const off = onFileSave(() => { if (!el.isConnected) { off(); return; } render(); });
  return el;
}

export function settings(section) {
  const rateOut = h('output', {}, `${state.settings.rate.toFixed(2)}×`);
  const rate = h('input', { type: 'range', min: '0.5', max: '1.3', step: '0.05', value: String(state.settings.rate), oninput: (e) => { setSetting('rate', Number(e.target.value)); rateOut.textContent = `${Number(e.target.value).toFixed(2)}×`; } });
  const file = h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', onchange: async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      importUniverse(JSON.parse(await f.text()));
      closeModal();
      toast({ kind: 'info', title: 'Universe restored', body: `${derived.litCount} stars are shining again.` });
      app.onUniverseReplaced?.();
    } catch (err) {
      toast({ kind: 'warn', title: 'Could not import', body: err.message });
    }
  } });
  const pasteArea = h('textarea', { class: 'note-input', rows: 4, placeholder: 'Paste a universe you copied earlier…', 'aria-label': 'Universe text to import' });
  const pasteStatus = h('span', { class: 'form-status', 'aria-live': 'polite' });
  const pasteBox = h('div', { class: 'stack', hidden: true }, pasteArea,
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn small primary', onclick: () => {
        try {
          importUniverse(JSON.parse(pasteArea.value));
          closeModal();
          toast({ kind: 'info', title: 'Universe restored', body: `${derived.litCount} stars are shining again.` });
          app.onUniverseReplaced?.();
        } catch (err) {
          pasteStatus.textContent = err instanceof SyntaxError ? 'That text is not a copied universe.' : err.message;
        }
      } }, 'Restore from text'),
      pasteStatus));
  let confirmReset = '';
  const resetBtn = (mode, label) => {
    const b = h('button', { class: 'btn ghost danger', onclick: () => {
      if (confirmReset !== mode) { confirmReset = mode; b.textContent = 'Click again — this erases your universe'; return; }
      resetUniverse(mode);
      closeModal();
      app.onUniverseReplaced?.();
    } }, label);
    return b;
  };

  const box = openModal({
    kicker: 'Ship settings',
    title: 'Settings',
    size: 'wide',
    body: h('div', { class: 'stack' },
      h('section', { class: 'set-group' },
        h('h3', {}, 'Sound'),
        toggle('Chimes', 'Every sector sings its own note.', state.settings.sound, (v) => { setSetting('sound', v); setSoundEnabled(v); }),
        toggle('Say new words aloud', 'Hear each word the moment you discover it.', state.settings.speakOnIgnite, (v) => setSetting('speakOnIgnite', v))),
      h('section', { class: 'set-group' },
        h('h3', {}, 'Reading'),
        toggle('Show English meanings', 'A small translation under each word in your sentences and on the map.', state.settings.gloss, (v) => { setSetting('gloss', v); app.forge?.render?.(); })),
      languagesSection(),
      genderSection(),
      h('section', { class: 'set-group', id: 'set-voice' },
        h('h3', {}, 'Voice'),
        speechSupported()
          ? [engineSection(),
            h('div', { class: 'field-label device-head' }, 'Device voice'),
            voiceSection(),
            h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Speed ', rateOut), rate),
            h('button', { class: 'btn small', onclick: () => speak(pack()?.hello || 'Lexicosmos', speechOpts()) }, icon('speak', 16), 'Test voice')]
          : h('p', { class: 'lede' }, 'Speech is not available in this browser.')),
      appSection(),
      h('section', { class: 'set-group' },
        h('h3', {}, 'Universe'),
        saveFileSection(),
        h('div', { class: 'field-label' }, 'One-off copies'),
        h('p', { class: 'lede' }, 'Export it as a file (or copy it as text) to keep a backup or move it to another device. Import accepts a file or pasted text.'),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', onclick: () => {
            const blob = new Blob([exportUniverse()], { type: 'application/json' });
            const a = h('a', { href: URL.createObjectURL(blob), download: `lexicosmos-${new Date().toISOString().slice(0, 10)}.json` });
            document.body.append(a);
            a.click();
            setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
          } }, icon('download', 16), 'Export'),
          h('button', { class: 'btn', onclick: async (e) => {
            const btn = e.currentTarget;
            try {
              await navigator.clipboard.writeText(exportUniverse());
              btn.lastChild.textContent = 'Copied';
            } catch {
              btn.lastChild.textContent = 'Copy blocked — use Export';
            }
            setTimeout(() => { btn.lastChild.textContent = 'Copy'; }, 2200);
          } }, icon('log', 16), h('span', {}, 'Copy')),
          h('button', { class: 'btn', onclick: () => file.click() }, icon('upload', 16), 'Import'),
          h('button', { class: 'btn ghost', onclick: () => { pasteBox.hidden = !pasteBox.hidden; if (!pasteBox.hidden) pasteArea.focus(); } }, 'Paste…'),
          file),
        pasteBox,
        pack()?.levels ? h('div', { class: 'row wrap' },
          h('button', { class: 'btn', onclick: () => { closeModal(); startPlacement({ fromSettings: true }); } }, icon('spark', 16), 'Find my level'),
          h('small', { class: 'dim' }, `You are at ${pack().levels[state.level - 1]?.cefr || ''} · level ${state.level}. The test can move you forward, never back.`)) : null,
        h('div', { class: 'field-label' }, `Start ${state.pack ? PACKS[state.pack].name : 'this universe'} over from the first star (your other languages are kept):`),
        h('div', { class: 'row wrap' }, resetBtn(state.pack || 'empty', `Start ${state.pack ? PACKS[state.pack].name : 'it'} over`))),
      h('section', { class: 'set-group about' },
        h('h3', {}, 'Why this works'),
        h('p', {}, 'You don’t need fifty thousand words. You need a few dozen you truly own — and the patterns that let each one slide into a thousand sentences. Every sector is a slot; every slot multiplies. Five subjects × twelve actions × fourteen things × eight times is already 6,720 sentences.'))),
  });
  if (section) {
    const target = box.querySelector(`#set-${section}`);
    if (target) requestAnimationFrame(() => { target.scrollIntoView({ block: 'start' }); target.classList.add('flash'); });
  }
}
