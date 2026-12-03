// Story Studio: write your own story, one sentence at a time.
//
// Each sentence you type is read by the grammar engine and shown back the way
// it should be: verbs agree with their subject and follow the clause's time
// word, a verb after "voglio / posso…" stays in the infinitive, describing
// words agree, nouns get the right article, and the word order is checked.
// Every change is explained. Unknown words can become new stars, and words
// you haven't lit yet light up when you use them.

import {
  state, derived, commit, persist, pack, resolveText, addWord, ignite, bumpSeen, bumpStat,
  saveGalaxy, addCharacter, characters, guessGender, findWord,
} from './store.js';
import {
  parseInput, sentenceSegments, sentenceText, paragraphSegments, paragraphText, subjectAt, fold, mergeTyped,
} from './language.js';
import { englishFor } from './english.js';
import { checkOrder, orderRule } from './order.js';
import { storySentence, canGenerate } from './generate.js';
import { recordStory } from './daily.js';
import { addMistake } from './notebook.js';
import { app, h, fill, icon, openModal, closeModal, toast } from './ui.js';
import { speak, unlockAudio, arpeggio, errorSound } from './sfx.js';
import { speechOpts } from './panels.js';
import { glossed } from './forge.js';

const W = () => state.words;
const norm = (s) => fold(String(s || '').toLowerCase()).replace(/[’‘]/g, "'").trim();
const personName = (p) => (pack()?.persons?.[p] || ['I', 'you', 'he/she', 'we', 'you all', 'they'][p] || '').split(' / ')[0];
const tenseName = (t) => pack()?.tenseNames?.[t] || { pres: 'present', past: 'past', imp: 'imperfect', fut: 'future' }[t] || t;
const agreeName = (g, pl, w) => (w?.agr && w.agr[0] === w.agr[1] ? (pl ? 'plural' : 'singular') : `${g === 'f' ? 'feminine' : 'masculine'} ${pl ? 'plural' : 'singular'}`);

const ARTICLES = {
  fr: { def: ['le', 'la', "l'", 'les'], indef: ['un', 'une', 'des', 'du', 'de', "d'", 'de la', "de l'"] },
  de: { def: ['der', 'die', 'das', 'den', 'dem', 'des'], indef: ['ein', 'eine', 'einen', 'einem', 'einer', 'eines', 'einige'] },
  it: { def: ['il', 'lo', 'la', "l'", 'i', 'gli', 'le'], indef: ['un', 'uno', 'una', "un'", 'dei', 'degli', 'delle'] },
  es: { def: ['el', 'la', 'los', 'las'], indef: ['un', 'una', 'unos', 'unas'] },
};

/** The story being written; kept with your universe so it survives a reload. */
function S() {
  if (!state.studio) state.studio = { title: '', cast: [], parts: [], joins: [] };
  return state.studio;
}

export function initStudio() {
  app.studio = { open, available: () => !!pack() && derived.litCount >= 3 };
}

// ------------------------------------------------------------- checking

/** A noun typed without a known article: "la libro" → the star "un libro", made singular and definite. */
function nounFor(text, article) {
  const t = norm(text);
  for (const w of derived.list) {
    // an uncounted noun: "de pain" is the star "du pain"
    if (!w.nouns && w.cat === 'thing' && norm(w.text.replace(/^(du|de la|de l'|des)\s*/i, '')) === t) return { w, num: null, det: null };
    if (!w.nouns) continue;
    const heads = [0, 1].map((k) => norm(w.nouns.def[k].replace(/^(il|lo|la|l'|i|gli|le|el|los|las|les|den|die|das)\s*/i, '')));
    const k = heads.indexOf(t);
    if (k < 0) continue;
    const arts = ARTICLES[state.pack] || ARTICLES.it;
    const det = article ? (arts.indef.includes(norm(article)) ? 'indef' : 'def') : w.det0 || 'def';
    return { w, num: k ? 'pl' : 'sg', det };
  }
  return null;
}

/**
 * Read a typed sentence. Returns { tokens, end, notes, unknown } where tokens are
 * ready for the story, notes explain each correction, and unknown lists words
 * that aren't stars yet.
 */
export function checkSentence(text) {
  const parsed = parseInput(text, resolveText);
  const raw = mergeTyped(parsed.tokens, W());
  const { end } = parsed;
  const words = W();
  const arts = ARTICLES[state.pack] || ARTICLES.it;
  const allArts = [...arts.def, ...arts.indef];
  const notes = [];
  const unknown = [];
  const tokens = [];
  const typed = [];
  // 1. resolve: known forms, nouns typed with any article, unknown words
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i];
    // "el" is the article, not "él" (the lookup ignores accents): an article stays an article
    const low = String(r.text).toLowerCase().replace(/[’‘]/g, "'");
    const nx = raw[i + 1];
    if (allArts.includes(low) && nx && (!r.wordId || words[r.wordId].text.toLowerCase() !== low)) {
      if (nx.wordId && words[nx.wordId]?.cat === 'thing') {
        const nw = words[nx.wordId];
        const det = arts.indef.includes(low) ? 'indef' : 'def';
        tokens.push({ wordId: nx.wordId, ...(nw.nouns ? { det, num: nx.num || (nw.plural ? 'pl' : 'sg') } : {}) });
        typed.push({ text: `${r.text} ${nx.text}`, guessed: true });
        i++;
        continue;
      }
      if (!nx.wordId) {
        const hit = nounFor(nx.text, r.text);
        if (hit) { tokens.push({ wordId: hit.w.id, ...(hit.num ? { num: hit.num, det: hit.det } : {}) }); typed.push({ text: `${r.text} ${nx.text}`, guessed: true }); i++; continue; }
      }
    }
    if (r.wordId) { tokens.push({ wordId: r.wordId, text: r.text, ...(r.fromKein ? { fromKein: true } : {}), ...(r.inf ? { inf: true } : {}), ...(r.person != null ? { person: r.person } : {}), ...(r.tense ? { tense: r.tense } : {}), ...(r.num ? { num: r.num } : {}), ...(r.det ? { det: r.det } : {}) }); typed.push(r); continue; }
    const isArt = allArts.includes(norm(r.text)) && raw[i + 1] && !raw[i + 1].wordId;
    const art = isArt ? r.text : null;
    const nounText = isArt ? raw[i + 1].text : r.text;
    const hit = nounFor(nounText, art);
    if (hit) {
      tokens.push({ wordId: hit.w.id, ...(hit.num ? { num: hit.num, det: hit.det } : {}) });
      typed.push({ text: art ? `${art} ${nounText}` : nounText, guessed: true });
      if (isArt) i++;
      continue;
    }
    unknown.push(r.text);
    tokens.push(null);
    typed.push(r);
  }
  if (unknown.length) return { tokens: [], end, notes, unknown };

  // 2. infinitives: after "voglio / posso / devo…" the verb stays in the infinitive;
  //    anywhere else a verb is conjugated for its subject
  tokens.forEach((t, i) => {
    const w = words[t.wordId];
    if (!w?.forms) return;
    let j = i - 1;
    if (state.pack === 'de') {
      // German: the infinitive sits at the end, so the modal can be anywhere earlier in the clause
      while (j >= 0 && words[tokens[j].wordId]?.cat !== 'link' && !(words[tokens[j].wordId]?.cat === 'modal' && !typed[j]?.inf)) j--;
      if (words[tokens[j]?.wordId]?.cat === 'link') j = -1;
    } else {
      while (j >= 0 && ['freq', 'core'].includes(words[tokens[j].wordId]?.cat) && !words[tokens[j].wordId]?.forms) j--;
    }
    const prev = words[tokens[j]?.wordId];
    const afterModal = prev?.cat === 'modal' && !typed[j]?.inf;
    if (afterModal && !t.inf && w.cat !== 'modal') {
      t.inf = true;
      delete t.person; delete t.tense;
      notes.push({ i, text: `After “${typed[j].text}” the next verb stays in the infinitive: “${w.text}”.` });
    } else if (!afterModal && t.inf && !(prev?.forms && !tokens[j].inf)) {
      delete t.inf;
      t.conj = true; // explained below, once we know the form
    }
    // a form you typed keeps its tense, even inside a story told in another tense
    if (!t.inf && typed[i]?.person != null) t.tense = typed[i].tense || 'pres';
  });

  // 3. word order (German: compare with how it should read; the engine places German words itself)
  const lang = state.pack;
  const allSegs = sentenceSegments(tokens, words, { capitalize: false, end: end || '.' }).filter((s) => s.kind === 'word');
  const order = lang === 'de' ? germanOrderNote(parsed.tokens, tokens, allSegs, words) : checkOrder(tokens, words);

  // 4. compare what you typed with how it should read — one token at a time
  //    (a German verb can be two pieces, "habe … gegessen"; French "ne…pas" wraps the verb)
  const byIndex = new Map();
  allSegs.forEach((x) => { const prev = byIndex.get(x.index); byIndex.set(x.index, prev ? { ...prev, text: `${prev.text} ${x.text}` } : { ...x }); });
  const segs = [...byIndex.values()];
  const bare = (x) => (lang === 'fr' ? String(x).replace(/\b(ne|pas)\b|\bn'/gi, ' ').replace(/\s+/g, ' ').trim() : x);
  segs.forEach((s) => {
    const t = typed[s.index];
    const w = words[s.wordId];
    if (!t || w.neg || norm(bare(t.text)) === norm(bare(s.text)) || notes.some((n) => n.i === s.index)) return;
    let why = null;
    if (tokens[s.index].conj) {
      why = `“${t.text}” is the infinitive; with “${personName(s.person)}” it's “${s.text}”.`;
    } else if (w.forms && !tokens[s.index].inf) {
      const tp = t.person;
      const tt = t.tense || 'pres';
      // name the subject as written: "Marco e Paolo" rather than "loro"
      const sub = subjectAt(tokens, words, s.index);
      const who = sub?.pair ? segs.filter((x) => x.index >= sub.at - 2 && x.index <= sub.at).map((x) => x.text).join(' ') : sub ? segs.find((x) => x.index === sub.at)?.text : null;
      if (tp != null && tp !== s.person) why = `“${t.text}” goes with “${personName(tp)}”; with “${who || personName(s.person)}” it's “${s.text}”.`;
      else if (tt !== s.tense) {
        const timeWord = tokens.map((x) => words[x.wordId]).find((x) => x?.cat === 'time');
        why = timeWord ? `“${timeWord.text}” puts the sentence in the ${tenseName(s.tense)}: “${s.text}”.` : `In the ${tenseName(s.tense)} it's “${s.text}”.`;
      }
    } else if (w.agr && s.agree) {
      const k = w.agr.findIndex((x) => norm(x) === norm(t.text));
      const sub = w.cat === 'quality' ? null : subjectAt(tokens, words, s.index);
      const what = sub?.pair ? segs.filter((x) => x.index >= sub.at - 2 && x.index <= sub.at).map((x) => x.text).join(' ')
        : s.agree.with >= 0 ? segs.find((x) => x.index === s.agree.with)?.text : null;
      const was = k >= 0 ? agreeName(k % 2 ? 'f' : 'm', k >= 2, w) : null;
      why = what ? `“${t.text}”${was ? ` is ${was}, but it` : ''} describes “${what}” (${agreeName(s.agree.g, s.agree.pl, w)}): “${s.text}”.` : null;
    } else if (lang === 'de' && s.kein) {
      why = `With “nicht”, a noun without “der / die / das” becomes “kein”: “${s.text}”.`;
    } else if (lang === 'de' && (w.nouns || w.kein) && /^(der|dem|des|einem|einer|eines)\b/i.test(t.text)) {
      why = `As the object it takes the accusative: “${s.text}”.`;
    } else if (lang === 'fr' && s.negDe) {
      why = `After “ne … pas”, un / une / des / du become “de”: “${s.text}”.`;
    } else if (lang === 'fr' && /'$/.test(s.text)) {
      why = `Before a vowel, “${t.text}” becomes “${s.text}”.`;
    } else if (w.nouns) {
      const g = { f: 'feminine', n: 'neuter' }[w.gender] || 'masculine';
      why = `“${w.nouns.def[0].replace(/^(il|lo|la|l'|el|le|les|den|die|das)\s*/i, '')}” is ${g}: “${s.text}”.`;
    }
    notes.push({ i: s.index, text: why || `“${t.text}” → “${s.text}”.` });
  });
  // written French needs both halves of the negation
  if (lang === 'fr' && tokens.some((t) => words[t.wordId]?.neg) && !/(^|\s)(ne|n')/i.test(text.replace(/[’‘]/g, "'"))) {
    const v = segs.find((x) => x.negated);
    if (v) notes.push({ i: v.index, text: `Written French needs both halves of the negation: “${v.text}”.` });
  }
  tokens.forEach((t) => delete t.conj);
  return { tokens, end: end || '.', notes, unknown, order };
}

/**
 * German word order: what you typed against how it should read. Returns null
 * when they match, or { german, text, reasons } with the rules that apply.
 */
function germanOrderNote(parsedTokens, tokens, segs, words) {
  // compare the ORDER of the words, not their forms: each typed word → the token it became
  const collapse = (xs) => xs.filter((x, k) => x !== xs[k - 1]);
  const rendered = collapse(segs.map((s) => s.index));
  const used = new Set();
  const typedSeq = [];
  for (const r of parsedTokens) {
    const low = String(r.text).toLowerCase();
    // an auxiliary folded into its verb ("habe … gegessen", "werde … essen")
    let k = tokens.findIndex((t) => t.text && t.wordId !== r.wordId && String(t.text).toLowerCase().split(' ')[0] === low && t.tense);
    // (a verb in two pieces appears twice: "habe" … "gegessen")
    if (k < 0 && r.wordId) k = tokens.findIndex((t, i) => t.wordId === r.wordId && !t.fromKein && (!used.has(i) || String(t.text || '').includes(' ')));
    if (k < 0) continue;
    used.add(k);
    if (rendered.includes(k)) typedSeq.push(k);
  }
  const right = segs.map((s) => s.text).join(' ');
  if (collapse(typedSeq).join(',') === rendered.join(',')) return null;
  const reasons = [];
  const first = segs[0];
  const fw = words[first?.wordId];
  const verbSegs = segs.filter((s) => words[s.wordId]?.forms);
  const finite = verbSegs.find((s) => !tokens[s.index]?.inf && !s.part);
  const sub = segs.find((s) => words[s.wordId]?.sub);
  const end = segs.filter((s) => s.part || (words[s.wordId]?.forms && tokens[s.index]?.inf));
  const opener = fw?.sub ? segs.find((x) => x.afterSub) : null;
  if (opener) reasons.push(`After a “${first.text} …” clause, the main clause starts with its verb: “…, ${opener.text} …”.`);
  if (fw?.sub) { /* the sub-clause rule below covers the first clause */ } else if (fw?.cat === 'time' && finite) reasons.push(`When the sentence starts with “${first.text}”, the verb comes next and then the subject: “${first.text} ${finite.text} …”.`);
  else if (finite) reasons.push(`In German the verb comes second: “${segs.slice(0, segs.indexOf(finite) + 1).map((x) => x.text).join(' ')} …”.`);
  if (end.length) reasons.push(`${end.some((x) => x.part && !/en$/.test(x.text)) ? 'The participle' : 'The infinitive'} goes to the end of the clause: “… ${end.map((x) => x.text).join(' ')}”.`);
  if (sub) {
    const k = segs.indexOf(sub);
    const clause = segs.slice(k).findIndex((x, j) => j > 0 && words[x.wordId]?.cat === 'link');
    const tail = segs.slice(k, clause > 0 ? k + clause : undefined).map((x) => x.text).join(' ');
    reasons.push(`After “${sub.text}” the verb goes to the end: “${tail}”.`);
  }
  return { german: true, text: right, reasons: reasons.slice(0, 3) };
}

// ------------------------------------------------------------------ UI
let lastCheck = null;

export function open() {
  if (!pack() || pack().id === 'en') { toast({ kind: 'info', title: 'Choose a language first', body: 'Story Studio works with Italian, Spanish, French and German.' }); return; }
  unlockAudio();
  render();
}

function render(keepText = '') {
  const st = S();
  const input = h('textarea', {
    class: 'text-input studio-input', rows: 2, placeholder: placeholder(), 'aria-label': 'Next sentence', spellcheck: 'false',
    onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runCheck(); } },
  });
  input.value = keepText;
  const result = h('div', { class: 'studio-result', 'aria-live': 'polite' });
  const ideas = h('div', { class: 'studio-ideas' });
  const insert = (text) => {
    const v = input.value;
    const at = input.selectionStart ?? v.length;
    const before = v.slice(0, at), after = v.slice(at);
    input.value = `${before}${before && !/\s$/.test(before) ? ' ' : ''}${text}${after && !/^\s/.test(after) ? ' ' : ''}${after}`;
    input.focus();
  };
  const runCheck = () => {
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    lastCheck = { text, ...checkSentence(text) };
    // corrections go to the notebook too
    if (!lastCheck.unknown.length && (lastCheck.notes.length || lastCheck.order)) {
      addMistake({
        from: 'Story Studio', yours: text, right: sentenceText(lastCheck.order?.german ? lastCheck.tokens : lastCheck.order?.order ? lastCheck.order.order.map((k) => lastCheck.tokens[k]) : lastCheck.tokens, W(), lastCheck.end),
        rules: [...lastCheck.notes.map((n) => n.text), ...(lastCheck.order?.reasons || [])], tokens: lastCheck.tokens, end: lastCheck.end,
      });
    }
    showResult(result, input);
  };

  // characters: chips insert the name; add new ones with he / she
  const castIds = st.cast.filter((id) => W()[id]);
  const castRow = h('div', { class: 'cast-row' },
    castIds.map((id) => h('button', { class: 'cast-chip on', title: 'Insert into the sentence', onclick: () => insert(W()[id].text) }, W()[id].text)),
    h('span', { class: 'studio-add-cast' },
      h('input', { class: 'text-input small', placeholder: 'Add a character…', maxlength: 24, 'aria-label': 'New character',
        onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); addCast(e.currentTarget.value, input.value); } } }),
      h('button', { class: 'btn small', onclick: (e) => addCast(e.currentTarget.previousSibling.value, input.value) }, icon('plus', 14), 'Add')));

  // quick words: subjects, time words and bridges you've lit
  const quick = (cat, n) => (derived.orbit[cat] || []).filter((id) => !W()[id].character).slice(0, n).map((id) => h('button', { class: 'mini-chip', style: { '--c': state.categories[cat]?.color }, onclick: () => insert(W()[id].text) }, W()[id].text));

  const segs = paragraphSegments(st.parts, st.joins, W());
  const story = st.parts.length
    ? h('p', { class: 'studio-story sentence' }, ...segs.flatMap((s) => {
      if (s.kind === 'punct') return [h('span', { class: 'end' }, s.text)];
      if (s.kind === 'join') return [s.sep, glossed(s.text, s.gloss, { class: 'w' })];
      return [s.sep, glossed(s.text, s.gloss, { class: 'w' })];
    }))
    : h('p', { class: 'studio-empty' }, 'Your story starts here. Give it a character, then write the first sentence below.');

  const titleIn = h('input', { class: 'name-input studio-title', value: st.title || '', placeholder: 'Untitled story', maxlength: 40, 'aria-label': 'Story title', oninput: (e) => { st.title = e.target.value; persist(); } });
  openModal({
    kicker: 'Story Studio', title: '', size: 'wide studio',
    body: h('div', { class: 'stack' },
      titleIn,
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Characters'), castRow),
      h('div', { class: 'studio-page' },
        story,
        st.parts.length ? h('div', { class: 'studio-parts' },
          h('small', { class: 'dim' }, `${st.parts.length} sentence${st.parts.length === 1 ? '' : 's'}`),
          h('button', { class: 'btn small ghost', onclick: () => { st.parts.pop(); st.joins.pop(); commit(); render(input.value); } }, 'Remove the last sentence'),
          h('button', { class: 'btn small ghost', onclick: () => speakStory() }, icon('speak', 14), 'Hear it')) : null),
      h('div', { class: 'field' },
        h('span', { class: 'field-label' }, st.parts.length ? 'Next sentence' : 'First sentence'),
        input,
        h('div', { class: 'studio-quick' }, quick('who', 6), quick('time', 6), st.parts.length ? quick('link', 6) : null),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn primary', onclick: runCheck }, 'Check'),
          canGenerate() ? h('button', { class: 'btn ghost', onclick: () => showIdeas(ideas, input) }, icon('spark', 14), 'Need an idea?') : null)),
      ideas,
      result),
    footer: [
      h('button', { class: 'btn ghost', onclick: () => newStory() }, 'New story'),
      st.parts.length >= 2 ? h('button', { class: 'btn ghost', onclick: openInGalaxy }, icon('galaxy', 16), 'Open in Galaxy') : null,
      h('span', { class: 'grow' }),
      h('button', { class: 'btn primary', disabled: st.parts.length < 2, title: st.parts.length < 2 ? 'Write at least two sentences' : null, onclick: saveBook }, icon('star', 16), st.savedId && state.galaxies[st.savedId] ? 'Update the book' : 'Save as a book'),
    ],
  });
  if (window.matchMedia('(pointer: fine)').matches) setTimeout(() => input.focus(), 60);
}

function placeholder() {
  const cast = S().cast.map((id) => W()[id]?.text).filter(Boolean);
  const who = cast[0] || ({ es: 'Yo', fr: 'Marie', de: 'Anna' }[pack()?.id] || 'Io');
  return {
    es: `e.g. Ayer ${who} compró un libro.`, fr: `e.g. Hier ${who} a acheté un livre.`, de: `e.g. Gestern hat ${who} ein Buch gekauft.`,
  }[pack()?.id] || `e.g. Ieri ${who} ha comprato un libro.`;
}

function addCast(name, keepText) {
  const n = String(name || '').trim().replace(/\s+/g, ' ');
  if (!n) return;
  const nice = n.charAt(0).toUpperCase() + n.slice(1);
  const clash = findWord(nice);
  if (clash && clash.cat !== 'who') { toast({ kind: 'warn', title: `“${nice}” is already a word`, body: 'Pick another name for your character.' }); return; }
  const w = addCharacter(nice, guessGender(nice));
  if (!w) return;
  if (!S().cast.includes(w.id)) S().cast.push(w.id);
  commit();
  render(keepText);
}

function showResult(box, input) {
  const c = lastCheck;
  const words = W();
  if (c.unknown.length) {
    errorSound();
    fill(box,
      h('p', { class: 'verdict wrong' }, c.unknown.length === 1 ? 'One word isn’t in your sky yet' : 'Some words aren’t in your sky yet'),
      h('ul', { class: 'reasons' }, c.unknown.map((u, k) => h('li', {}, `“${u}” `,
        // a capitalised word in the middle of a sentence is probably a name
        /^\p{Lu}/u.test(u) && (k > 0 || c.unknown.length === 1) ? h('button', { class: 'btn small', onclick: () => { addCast(u, input.value); } }, icon('plus', 14), 'Add as a character') : null,
        h('button', { class: 'btn small ghost', onclick: () => { const w = addWord({ text: u, cat: 'uncharted' }, { quiet: true }); if (w) { app.panels.classify([w.id]); toast({ kind: 'info', title: `“${w.text}” is a new star`, body: 'Give it a sector, then check the sentence again.' }); } } }, icon('plus', 14), 'Add as a new star')))),
      h('p', { class: 'lede dim' }, 'Check the spelling, or add it — then press Check again.'));
    return;
  }
  // order: offer the fix in place
  let tokens = c.tokens;
  const orderBox = c.order?.german ? h('div', { class: 'order-check' },
    h('div', { class: 'order-head' }, h('span', { class: 'kicker' }, '↹ Word order')),
    h('ul', { class: 'reasons' }, c.order.reasons.map((r) => h('li', {}, r))),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn small primary', onclick: () => { input.value = c.order.text; lastCheck = { ...c, order: null }; showResult(box, input); } }, 'Fix the order'),
      h('button', { class: 'btn small ghost', onclick: () => { lastCheck = { ...c, order: null }; showResult(box, input); } }, 'OK'))) : c.order ? (() => {
    const better = c.order.order.map((i) => tokens[i]);
    const plain = sentenceSegments(better, words, { capitalize: false, end: c.end }).filter((s) => s.kind === 'word');
    const seq = better.map((t, j) => ({ text: plain.find((p) => p.index === j)?.text || words[t.wordId].text, wordId: t.wordId, inf: !!t.inf }));
    const reasons = [...new Set([...c.order.moved].map((i) => orderRule(seq, c.order.order.indexOf(i), words).text))];
    return h('div', { class: 'order-check' },
      h('div', { class: 'order-head' }, h('span', { class: 'kicker' }, '↹ Word order')),
      h('ul', { class: 'reasons' }, reasons.slice(0, 3).map((r) => h('li', {}, r))),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small primary', onclick: () => { lastCheck = { ...c, tokens: better, order: null }; input.value = sentenceText(better, words, c.end); showResult(box, input); } }, 'Fix the order'),
        h('button', { class: 'btn small ghost', onclick: () => { lastCheck = { ...c, order: null }; showResult(box, input); } }, 'Keep mine')));
  })() : null;
  const segs = sentenceSegments(tokens, words, { end: c.end, tense: storyTense() });
  const changed = new Set(c.notes.map((n) => n.i));
  const ok = !c.notes.length && !c.order;
  if (ok) arpeggio(tokens.map((t) => words[t.wordId]?.cat), 0.04);
  fill(box,
    h('p', { class: `verdict ${ok ? 'right' : 'fix'}` }, ok ? '✦ Looks right' : c.notes.length ? `${c.notes.length} correction${c.notes.length === 1 ? '' : 's'}` : 'Check the word order'),
    h('p', { class: 'sentence studio-preview' }, ...segs.flatMap((s) => [s.sep, s.kind === 'punct' ? s.text : glossed(s.text, s.gloss, { class: `w${changed.has(s.index) ? ' fixed' : ''}` })]), h('span', { class: 'end' }, c.end)),
    c.notes.length ? h('ul', { class: 'reasons' }, c.notes.map((n) => h('li', {}, n.text))) : null,
    h('p', { class: 'studio-en' }, h('span', { class: 'field-label' }, 'In English: '), englishFor(tokens, words, c.end)),
    orderBox,
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn primary', onclick: () => addSentence(tokens, c.end) }, icon('plus', 16), c.notes.length ? 'Add the corrected sentence' : 'Add to the story'),
      h('button', { class: 'btn ghost', onclick: () => speak(sentenceText(tokens, words, c.end), speechOpts()) }, icon('speak', 16), 'Hear it'),
      c.notes.length ? h('button', { class: 'btn ghost', onclick: () => { input.value = sentenceText(tokens, words, c.end); input.focus(); } }, 'Edit the corrected version') : null));
}

/** The tense the story is in by now, so a sentence without a time word reads in it. */
function storyTense() {
  const st = S();
  if (!st.parts.length) return 'pres';
  return paragraphSegments(st.parts, st.joins, W()).filter((s) => s.kind === 'word').pop()?.tense || 'pres';
}

function addSentence(tokens, end) {
  const st = S();
  const words = W();
  // using a word you haven't lit yet lights it
  const fresh = tokens.filter((t) => !words[t.wordId].lit).map((t) => t.wordId);
  fresh.forEach((id) => ignite(id, { quiet: true }));
  st.parts.push({ tokens: tokens.map((t) => ({ ...t, var: false })), end, name: 'your sentence' });
  if (st.parts.length > 1) st.joins.push(null);
  // a new subject in the story becomes one of its characters
  tokens.forEach((t) => { if (words[t.wordId]?.character && !st.cast.includes(t.wordId)) st.cast.push(t.wordId); });
  bumpStat('made');
  bumpStat('written');
  bumpSeen(tokens.map((t) => t.wordId));
  commit();
  arpeggio(tokens.map((t) => words[t.wordId]?.cat), 0.05);
  speak(sentenceText(tokens, words, end), speechOpts());
  if (fresh.length) toast({ kind: 'info', title: `${fresh.length} new star${fresh.length === 1 ? '' : 's'} lit by your story`, body: fresh.map((id) => words[id].text).join(', ') });
  lastCheck = null;
  render();
}

function showIdeas(box, input) {
  const st = S();
  const cast = st.cast.filter((id) => W()[id]);
  const opts = { cast: cast.length ? cast : (derived.orbit.who || []).slice(0, 2), timeline: 'arc', length: Math.max(5, st.parts.length + 2) };
  const seen = new Set();
  const ideas = [];
  for (let k = 0; k < 12 && ideas.length < 3; k++) {
    const s = storySentence(opts, st.parts.length);
    if (!s) break;
    const text = sentenceText(s.tokens, W(), s.end);
    if (seen.has(text)) continue;
    seen.add(text);
    ideas.push({ text, en: englishFor(s.tokens, W(), s.end) });
  }
  fill(box,
    h('div', { class: 'branch-head' }, h('span', { class: 'kicker' }, 'Ideas'), h('span', { class: 'dim' }, 'Tap one to put it in the box, then change it as you like')),
    h('div', { class: 'branch-choices' }, ideas.map((x, k) => h('button', { class: 'branch-choice', onclick: () => { input.value = x.text; input.focus(); fill(box); } },
      h('span', { class: 'branch-n' }, String.fromCharCode(65 + k)),
      h('span', { class: 'branch-text' }, h('span', { class: 'branch-target' }, x.text), h('span', { class: 'branch-en' }, x.en))))));
}

function speakStory() {
  const st = S();
  if (!st.parts.length) return;
  speak(paragraphText(st.parts, st.joins, W()), speechOpts());
  bumpStat('spoken');
}

function storyName() {
  const st = S();
  if ((st.title || '').trim()) return st.title.trim();
  const who = st.cast.map((id) => W()[id]?.text).filter(Boolean);
  return who.length ? `${who.join(' & ')} · my story` : 'My story';
}

function saveBook() {
  const st = S();
  if (st.parts.length < 2) return;
  const first = !st.savedId || !state.galaxies[st.savedId];
  st.savedId = saveGalaxy({ id: st.savedId, name: storyName().slice(0, 40), parts: st.parts, joins: st.joins, book: true });
  if (first) { bumpStat('stories'); recordStory(); }
  commit();
  toast({ kind: 'signal', title: `${first ? 'New book' : 'Book updated'}: ${storyName()}`, body: 'It’s in Logbook → Galaxies.', action: { label: 'Logbook', fn: () => { closeModal(); app.log.show('galaxies'); } } });
  render();
}

function openInGalaxy() {
  const st = S();
  state.galaxyDraft = { parts: st.parts.map((p) => ({ ...p, tokens: p.tokens.map((t) => ({ ...t })) })), joins: st.joins.slice(), name: storyName().slice(0, 40), editingId: st.savedId && state.galaxies[st.savedId] ? st.savedId : null };
  commit();
  closeModal();
  app.galaxy.open();
}

function newStory() {
  const st = S();
  if (st.parts.length && !(st.savedId && state.galaxies[st.savedId])) {
    if (!window.confirm('Start a new story? This one isn’t saved as a book yet.')) return;
  }
  state.studio = { title: '', cast: st.cast.slice(), parts: [], joins: [] };
  commit();
  render();
}
