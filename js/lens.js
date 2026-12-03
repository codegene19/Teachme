// Grammar lenses for the Forge: colour the sentence by tense, person,
// gender or (in German) case, and explain each colour with the words of
// the sentence you built.

import { pack } from './store.js';
import { sentenceSegments, subjectAt, clauseTenses } from './language.js';

export const LENSES = [
  { id: 'tense', label: 'Tense' },
  { id: 'person', label: 'Person' },
  { id: 'gender', label: 'Gender' },
  { id: 'case', label: 'Case', only: 'de' },
];
export const lensesFor = (lang) => LENSES.filter((l) => !l.only || l.only === lang);

const q = (s) => `“${s}”`;
const tenseName = (t) => pack()?.tenseNames?.[t] || { pres: 'present', past: 'past', imp: 'imperfect', fut: 'future' }[t] || t;

// ------------------------------------------------------------------ tense
const TENSE_COLOR = { pres: '#8fb4ff', past: '#ff9b7a', imp: '#c7a2ff', fut: '#6ff2b4' };
const TENSE_HOW = {
  it: { pres: 'the plain present: what happens now or usually', past: 'avere or essere + the past participle', imp: 'endings in -avo / -evo / -ivo: what used to happen, or was going on', fut: 'endings in -rò / -rai / -rà: what will happen' },
  es: { pres: 'the plain present: what happens now or usually', past: 'one word for a finished action: -é / -aste / -ó', imp: 'endings in -aba / -ía: what used to happen, or was going on', fut: 'the infinitive + -é / -ás / -á' },
  fr: { pres: 'the plain present: what happens now or usually', past: 'avoir or être + the past participle', imp: 'the nous stem + -ais / -ait / -ions: what used to happen, or was going on', fut: 'the infinitive + -ai / -as / -a' },
  de: { pres: 'the plain present — it also covers the near future', past: 'haben or sein + the participle at the end of the clause', imp: 'the one-word past, used mostly with sein, haben and the modal verbs', fut: 'werden + the infinitive at the end of the clause' },
  en: { pres: 'the plain present', past: 'the past', imp: 'the past, ongoing', fut: 'will + verb' },
};

const COND_COLOR = '#ffd27a';
const isConditional = (w) => w?.cat === 'modal' && /^(would|could|should)\b/i.test(String(w.gloss || ''));
const personOf = (tokens, words, i) => subjectAt(tokens, words, i)?.person ?? tokens[i]?.person ?? 0;

function tenseLens(segs, tokens, words) {
  const lang = pack()?.id;
  const tenses = clauseTenses(tokens, words);
  const marks = [];
  const rules = [];
  const used = new Set();
  const usedCond = new Set();
  // clauses, split at link words, as token index ranges
  const ranges = [];
  let start = 0;
  tokens.forEach((t, i) => { if (i > start && words[t.wordId]?.cat === 'link') { ranges.push([start, i]); start = i; } });
  ranges.push([start, tokens.length]);
  let prevTense = null;
  for (const [a, b] of ranges) {
    const inClause = (s) => s.index >= a && s.index < b;
    const verbs = segs.filter((s) => inClause(s) && words[s.wordId]?.forms && !tokens[s.index]?.inf);
    const infs = segs.filter((s) => inClause(s) && words[s.wordId]?.forms && tokens[s.index]?.inf);
    const t = tenses[a] || 'pres';
    const timeSeg = segs.find((s) => inClause(s) && words[s.wordId]?.cat === 'time');
    const timeWord = timeSeg ? words[timeSeg.wordId] : null;
    const color = TENSE_COLOR[t] || '#8fb4ff';
    if (!verbs.length) { prevTense = t; continue; }
    used.add(t);
    verbs.forEach((s) => marks.push({ index: s.index, color, tag: tenseName(t) }));
    if (timeSeg) marks.push({ index: timeSeg.index, color, tag: 'time', soft: true });
    infs.forEach((s) => marks.push({ index: s.index, color: '#9aa3c7', tag: 'infinitive', soft: true }));
    const verbText = [...new Set(verbs.map((s) => s.text))].join(' … ');
    // polite conditionals (vorrei, voudrais, möchte…) have no ordinary tense
    const cond = verbs.map((s) => words[s.wordId]).find(isConditional);
    if (cond) {
      const v0 = verbs.find((s) => words[s.wordId] === cond);
      const p = personOf(tokens, words, v0.index);
      const pastForm = cond.tenses?.past?.[p];
      const pastNow = t === 'past' || t === 'imp';
      marks.forEach((m) => { if (verbs.some((s) => s.index === m.index)) { m.tag = pastNow ? 'past cond.' : 'conditional'; m.color = COND_COLOR; } });
      used.delete(t); usedCond.add(pastNow);
      const gl = String(cond.gloss || '').split(' / ')[0];
      if (pastNow) rules.push(`${timeSeg ? q(timeSeg.text) : 'The clause'} puts it in the past, so the polite ${q(gl)} becomes ${q(verbText)}: the past conditional (${gl.replace(/^would like$/, 'would have liked').replace(/^could$/, 'could have').replace(/^should$/, 'should have')}).`);
      else {
        const shown = pastForm && pack()?.id === 'de' ? pastForm.replace(' ', ' … ') : pastForm;
        rules.push(`${q(verbText)} is a polite conditional (${gl}) — softer than a plain present.${shown && pastForm !== verbText ? ` With a past time word it becomes ${q(shown)}.` : ''}`);
      }
      if (infs.length) rules.push(`${q(infs.map((s) => s.text).join(' '))} stays in the infinitive after it.`);
      prevTense = t;
      continue;
    }
    let why;
    if (timeWord?.tense) why = `${q(timeSeg.text)} points to the ${tenseName(t)}`;
    else if (timeSeg) why = `${q(timeSeg.text)} keeps it in the ${tenseName(t)}`;
    else if (tokens.slice(a, b).some((x) => x.tense)) why = `You typed the ${tenseName(t)}`;
    else if (prevTense && a > 0) why = `No time word here, so it follows the clause before: ${tenseName(t)}`;
    else why = `No time word, so the verb is in the ${tenseName(t)}`;
    rules.push(`${why} → ${q(verbText)}: ${TENSE_HOW[lang]?.[t] || tenseName(t)}.`);
    if (infs.length) rules.push(`${q(infs.map((s) => s.text).join(' '))} stays in the infinitive — only the first verb shows the tense.`);
    prevTense = t;
  }
  if (!rules.length) rules.push('Add a verb to see its tense. Then try a time word like yesterday or tomorrow — the verb changes with it.');
  else if (!segs.some((s) => words[s.wordId]?.cat === 'time')) rules.push('Try adding a time word (yesterday, tomorrow, in those days) and watch the verb move into another tense.');
  const legend = ['pres', 'past', 'imp', 'fut'].filter((t) => used.has(t)).map((t) => ({ color: TENSE_COLOR[t], label: tenseName(t) }));
  if (usedCond.size) legend.push({ color: COND_COLOR, label: 'polite conditional' });
  return { marks, rules: rules.slice(0, 5), legend };
}

// ------------------------------------------------------------------ person
const PERSON_COLOR = ['#ffd25e', '#ff8fd6', '#8fb4ff', '#ffb35c', '#c7a2ff', '#6ff2b4'];
const PERSON_EN = ['I', 'you', 'he / she', 'we', 'you all', 'they'];
const PERSON_LONG = ['1st person singular', '2nd person singular', '3rd person singular', '1st person plural', '2nd person plural', '3rd person plural'];

// "mangiare becomes mangia" only when the star is an infinitive that really changed
const becomes = (w, verb) => {
  return !isConditional(w) && verb.toLowerCase() !== w.text.toLowerCase() ? `, so ${q(w.text)} becomes ${q(verb)}` : `, so the verb is ${q(verb)}`;
};

function personLens(segs, tokens, words) {
  const marks = [];
  const rules = [];
  const used = new Set();
  const persons = pack()?.persons || PERSON_EN;
  const segAt = (i) => segs.find((s) => s.index === i);
  for (const s of segs) {
    const w = words[s.wordId];
    if (!w?.forms || tokens[s.index]?.inf) continue;
    if (marks.some((m) => m.index === s.index)) continue;
    let sub = subjectAt(tokens, words, s.index);
    // German puts the subject after the verb ("Morgen trinken wir…"): look ahead in the clause
    if (!sub) {
      for (let j = s.index + 1; j < tokens.length; j++) {
        const o = words[tokens[j]?.wordId];
        if (!o || o.cat === 'link') break;
        if (o.person != null) { sub = { person: o.person, g: o.gender || 'm', at: j }; break; }
      }
    }
    const p = sub ? sub.person : tokens[s.index]?.person ?? 0;
    const color = PERSON_COLOR[p];
    used.add(p);
    marks.push({ index: s.index, color, tag: PERSON_EN[p] });
    const verb = segs.filter((x) => x.index === s.index).map((x) => x.text).join(' … ');
    if (sub) {
      const sg = segAt(sub.at);
      // "j'" reads better as "je"
      const subj = sg && /'$/.test(sg.text) ? { ...sg, text: words[tokens[sub.at].wordId].text } : sg;
      if (sub.pair) {
        const first = segAt(sub.at - 2);
        [sub.at - 2, sub.at - 1, sub.at].forEach((k) => marks.push({ index: k, color, tag: k === sub.at ? PERSON_EN[p] : '', soft: k !== sub.at }));
        rules.push(`${q(`${first?.text} ${segAt(sub.at - 1)?.text} ${subj?.text}`)} together are ${q(persons[p])} (${PERSON_EN[p]})${becomes(w, verb)}.`);
      } else {
        marks.push({ index: sub.at, color, tag: PERSON_EN[p] });
        const isName = !!words[tokens[sub.at].wordId]?.character;
        rules.push(`${q(subj?.text)} is ${isName ? `a name, so it counts as ${q(persons[p])}` : `the ${PERSON_LONG[p]} (${PERSON_EN[p]})`}${becomes(w, verb)}.`);
      }
    } else {
      rules.push(`No subject is written, so ${q(verb)} uses the ${PERSON_LONG[p]} (${PERSON_EN[p]}) — the ending alone says who.`);
    }
    // describing words that follow the same subject
    for (const x of segs) {
      if (x.agree && x.agree.with === sub?.at && words[x.wordId]?.cat !== 'quality' && !marks.some((m) => m.index === x.index)) {
        marks.push({ index: x.index, color, tag: x.agree.pl ? 'plural' : 'singular', soft: true });
        rules.push(`${q(x.text)} describes ${q(segAt(sub.at)?.text)}, so it is ${x.agree.pl ? 'plural' : 'singular'} too.`);
      }
    }
  }
  for (const s of segs) {
    if (words[s.wordId]?.forms && tokens[s.index]?.inf) marks.push({ index: s.index, color: '#9aa3c7', tag: 'infinitive', soft: true });
  }
  if (!rules.length) rules.push('Add a subject and a verb — then spin the subject and watch the verb’s ending follow it.');
  else if (pack()?.id === 'it' || pack()?.id === 'es') rules.push('Italian and Spanish often drop the subject: the verb’s ending already says who.');
  const legend = [...used].sort().map((p) => ({ color: PERSON_COLOR[p], label: `${persons[p]} · ${PERSON_EN[p]}` }));
  return { marks, rules: rules.slice(0, 5), legend };
}

// ------------------------------------------------------------------ gender
const GENDER_COLOR = { m: '#7ab8ff', f: '#ff8fc8', n: '#9ef0c8' };
const GENDER_NAME = { m: 'masculine', f: 'feminine', n: 'neuter' };
const ARTICLE_GENDER = {
  it: { il: 'm', lo: 'm', la: 'f', un: 'm', uno: 'm', una: 'f', "un'": 'f' },
  es: { el: 'm', la: 'f', un: 'm', una: 'f' },
  fr: { le: 'm', la: 'f', un: 'm', une: 'f' },
  de: { den: 'm', der: 'm', die: 'f', das: 'n', einen: 'm', eine: 'f', ein: 'n' },
};
function nounGender(w) {
  if (w.gender) return w.gender;
  const lang = pack()?.id;
  for (const f of [w.nouns?.def?.[0], w.nouns?.indef?.[0], w.text]) {
    const art = String(f || '').toLowerCase().match(/^(un'|[^\s']+)/)?.[1];
    if (art && ARTICLE_GENDER[lang]?.[art]) return ARTICLE_GENDER[lang][art];
  }
  return null;
}
const GENDER_TAG = { m: 'masc', f: 'fem', n: 'neut' };
const ARTICLES = new Set("il lo la l' i gli le un uno una un' dei degli delle del della dello dell' el los las unos unas les une des du de d' der die das den dem des ein eine einen einem einer einige kein keine keinen".split(' '));
/** The article a noun phrase starts with, or '' ("música" has none). */
function articleOf(text) {
  const m = String(text).match(/^(l'|un'|d'|dell'|[^\s']+)(\s|(?<='))/i);
  return m && ARTICLES.has(m[1].toLowerCase()) ? m[1] : '';
}

function genderLens(segs, tokens, words) {
  const marks = [];
  const rules = [];
  const used = new Set();
  const lang = pack()?.id;
  const segAt = (i) => segs.find((s) => s.index === i);
  for (const s of segs) {
    const w = words[s.wordId];
    if (!w) continue;
    if (w.cat === 'thing' && (w.nouns || w.gender)) {
      const g = nounGender(w);
      if (!g) continue;
      const pl = s.noun?.pl;
      used.add(g);
      marks.push({ index: s.index, color: GENDER_COLOR[g], tag: `${GENDER_TAG[g]}${pl ? ' pl' : ''}` });
      const art = articleOf(s.text);
      if (!art) rules.push(`${q(s.text)} — ${GENDER_NAME[g]}${pl ? ', many' : ''}.`);
      else if (lang === 'de' && pl) rules.push(`${q(s.text)} — ${GENDER_NAME[g]}, but in the plural every gender takes ${q(art.toLowerCase() === 'einige' ? 'einige' : 'die')}.`);
      else if (lang === 'de') rules.push(`${q(s.text)} — ${GENDER_NAME[g]}: that’s why it’s ${q(art)}.`);
      else if (pl) rules.push(`${q(s.text)} — ${GENDER_NAME[g]}, many: the article ${q(art)} shows both.`);
      else rules.push(`${q(s.text)} — ${GENDER_NAME[g]}${art ? `, so the article is ${q(art)}` : ''}.`);
    } else if (w.agr && s.agree) {
      const g = s.agree.g || 'm';
      used.add(g);
      marks.push({ index: s.index, color: GENDER_COLOR[g], tag: `${GENDER_TAG[g]}${s.agree.pl ? ' pl' : ''}` });
      const owner = s.agree.with >= 0 ? segAt(s.agree.with) : null;
      const shape = `${GENDER_NAME[g]} ${s.agree.pl ? 'plural' : 'singular'}`;
      if (owner) {
        rules.push(`${q(s.text)} agrees with ${q(owner.text)}: ${shape}.${s.agree.own ? ' (For “I” and “you”, Lexicosmos uses the gender you chose in Settings.)' : ''}`);
        if (!marks.some((m) => m.index === owner.index)) marks.push({ index: owner.index, color: GENDER_COLOR[g], tag: '', soft: true });
      } else rules.push(`${q(s.text)} is ${shape}.`);
    }
  }
  if (lang === 'de' && rules.length) rules.push('German describing words after sein (“ich bin müde”) never change — only the articles show gender.');
  if (!rules.length) rules.push(lang === 'de' ? 'Add a thing like “einen Kaffee” to see its gender.' : 'Add a thing and a describing word (“la pizza economica”) to see them agree.');
  const legend = ['m', 'f', 'n'].filter((g) => used.has(g)).map((g) => ({ color: GENDER_COLOR[g], label: GENDER_NAME[g] }));
  return { marks, rules: rules.slice(0, 5), legend };
}

// ------------------------------------------------------------------ case (German)
const CASE_COLOR = { Nom: '#ffd25e', Akk: '#ff8f6b', Dat: '#7ae6ff' };
const CASE_NAME = { Nom: 'Nominativ', Akk: 'Akkusativ', Dat: 'Dativ' };
const CONTRACT = { im: 'in dem', am: 'an dem', beim: 'bei dem', vom: 'von dem', zum: 'zu dem', zur: 'zu der', ins: 'in das', ans: 'an das' };
const DAT_PREP = /^(im|am|beim|vom|zum|zur|mit|aus|bei|von|zu|nach|seit|gegenüber)\b|^(in|an|auf|unter|über|vor|hinter|neben|zwischen) (der|dem|einem|einer|den)\b/i;
const AKK_PREP = /^(ins|ans|für|durch|gegen|ohne|um)\b|^(in|an|auf|unter|über|vor|hinter|neben|zwischen) (die|das|den|einen|eine)\b/i;

function caseLens(segs, tokens, words) {
  const marks = [];
  const rules = [];
  const used = new Set();
  const mark = (s, c) => { used.add(c); marks.push({ index: s.index, color: CASE_COLOR[c], tag: c }); };
  for (const s of segs) {
    const w = words[s.wordId];
    if (!w) continue;
    if (w.cat === 'who') {
      mark(s, 'Nom');
      rules.push(`${q(s.text)} is the subject — the one doing it: ${CASE_NAME.Nom}.`);
    } else if (w.cat === 'thing') {
      mark(s, 'Akk');
      const g = nounGender(w);
      const art = articleOf(s.text).toLowerCase();
      if (s.noun?.pl) rules.push(`${q(s.text)} is the object: ${CASE_NAME.Akk}. In the plural nothing changes.`);
      else if (g === 'm') rules.push(`${q(s.text)} is the object: ${CASE_NAME.Akk}. Masculine words change — ${art === 'den' ? 'der → den' : art === 'keinen' ? 'kein → keinen' : 'ein → einen'}.`);
      else if (g && art) rules.push(`${q(s.text)} is the object: ${CASE_NAME.Akk}. Only masculine words change, so ${GENDER_NAME[g]} ${q(art)} stays the same.`);
      else if (g) rules.push(`${q(s.text)} is the object: ${CASE_NAME.Akk}. It’s ${GENDER_NAME[g]}, and only masculine words change.`);
      else rules.push(`${q(s.text)} is the object: ${CASE_NAME.Akk}.`);
    } else if (w.cat === 'place') {
      const first = s.text.split(' ')[0].toLowerCase();
      const full = CONTRACT[first] ? ` (${CONTRACT[first]} ${s.text.split(' ').slice(1).join(' ')})` : '';
      if (AKK_PREP.test(s.text)) { mark(s, 'Akk'); rules.push(`${q(s.text)}${full} says where to — movement, so ${CASE_NAME.Akk}.`); }
      else if (DAT_PREP.test(s.text)) { mark(s, 'Dat'); rules.push(`${q(s.text)}${full} says where — no movement, so ${CASE_NAME.Dat}.`); }
    }
  }
  if (!rules.length) rules.push('Add a subject, an object and a place to see the three cases.');
  const legend = ['Nom', 'Akk', 'Dat'].filter((c) => used.has(c)).map((c) => ({ color: CASE_COLOR[c], label: CASE_NAME[c] }));
  return { marks, rules: rules.slice(0, 5), legend };
}

/**
 * The lens view of a sentence: { marks: [{ index, color, tag, soft? }], rules: [text], legend: [{ color, label }] }.
 * `index` is the token index, as on the sentence's word elements.
 */
export function lensView(lens, tokens, words, end = '.') {
  if (!tokens.length) return { marks: [], rules: [], legend: [] };
  const segs = sentenceSegments(tokens, words, { capitalize: false, end }).filter((s) => s.kind === 'word');
  const fn = { tense: tenseLens, person: personLens, gender: genderLens, case: caseLens }[lens];
  return fn ? fn(segs, tokens, words) : { marks: [], rules: [], legend: [] };
}
