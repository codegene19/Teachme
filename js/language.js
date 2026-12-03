// Turning tokens into sentences, sentences into paragraphs, and counting how
// many different sentences a template can produce.
//
// Grammar: a word may carry
//   forms  — six present-tense forms (I, you, he/she, we, you all, they)
//   num    — [singular, plural] forms (adjectives)
//   person — 0..5 for subject pronouns
//   agr    — [m sg, f sg, m pl, f pl] for words that agree in gender too:
//            feelings agree with their subject ("lei è stanca"), qualities
//            with the noun before them ("una casa nuova", "i biglietti cari")
//   gender / plural — on subjects and nouns ("la casa" → f, "i soldi" → plural)
//   nouns  — { def: [one, many], indef: [one, many] } for countable nouns; a token
//            may carry num ('sg' | 'pl') and det ('def' | 'indef') to pick one
// Each verb/adjective agrees with the nearest subject *before* it, so
// "io voglio … perché tu hai …" conjugates each clause on its own.
// A token may carry `inf` (use the infinitive), `slot` (the sector a variable
// orbits) and `person` (a subject implied by the verb form, e.g. "Voglio…").

import { checkOrder } from './order.js';

const APOS = /[’‘`´]/g;
const STRIP = /[.,!?;:"“”„«»()[\]{}<>¿¡…]/g;

export const norm = (s) => String(s ?? '').toLowerCase().replace(APOS, "'").replace(/\s+/g, ' ').trim();
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
export const cap = (s) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);

let G = { invert: false, selfGender: 'm' };
/** Language-wide rules, e.g. Spanish opening marks ¿ ¡. */
export function setGrammar(g) { G = { ...G, ...g }; }

export function cleanWordText(s) {
  return String(s ?? '').replace(APOS, "'").replace(STRIP, '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

/**
 * Split free text into tokens, greedily matching known multi-word chunks
 * ("at home", "tengo que", "ogni giorno") first. `resolve(phrase)` returns
 * { id, person?, inf? } for a known word form, or null.
 */
export function parseInput(text, resolve) {
  const raw = String(text ?? '').replace(APOS, "'");
  const endMatch = raw.trim().match(/([.?!])["”')]*$/);
  const end = endMatch ? endMatch[1] : null;
  // elisions come apart ("j'ai" → "j'" + "ai") and phrases glue them back ("l'eau")
  const parts = raw.replace(STRIP, ' ').split(/\s+/).filter(Boolean)
    .flatMap((p) => { const m = p.match(/^((?:[a-zàâéèêîôûç]{1,2}|qu|jusqu|lorsqu|puisqu)')(.+)$/i); return m ? [m[1], m[2]] : [p]; });
  const tokens = [];
  let i = 0;
  while (i < parts.length) {
    let hit = null;
    for (let len = Math.min(6, parts.length - i); len >= 1; len--) {
      const phrase = parts.slice(i, i + len).join(' ').replace(/' /g, "'");
      const info = resolve(phrase);
      if (info) { hit = { phrase, info, len }; break; }
    }
    if (hit) {
      const tok = { text: hit.phrase, wordId: hit.info.id };
      if (hit.info.inf) tok.inf = true;
      if (hit.info.person != null) tok.person = hit.info.person;
      if (hit.info.tense) tok.tense = hit.info.tense;
      if (hit.info.num) tok.num = hit.info.num;
      if (hit.info.det) tok.det = hit.info.det;
      if (hit.info.neg) tok.neg = true;
      if (hit.info.pp) tok.pp = true;
      tokens.push(tok);
      i += hit.len;
    } else { tokens.push({ text: parts[i], wordId: null }); i += 1; }
  }
  return { tokens, end };
}

/** Tokens in the canonical order (German is typed verb-second; the engine and English think canonical). */
export function canonicalTokens(tokens, words) {
  if (G.lang !== 'de') return tokens;
  const fix = checkOrder(tokens, words);
  return fix ? fix.order.map((k) => tokens[k]) : tokens;
}

const DE_WERDEN = ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'];

/**
 * Typed text, made into tokens the engine understands:
 *  German — "habe … gegessen" / "werde … essen" become one verb in the Perfekt / Futur,
 *           and "kein Brot" becomes "nicht" + "Brot";
 *  French — "ne … pas" typed as two words is one negation.
 * Returns the tokens (unknown words keep wordId null).
 */
export function mergeTyped(tokens, words) {
  const lang = G.lang;
  let out = tokens.slice();
  if (lang === 'de') {
    const negId = Object.values(words).find((w) => w.neg)?.id;
    const isLink = (t) => words[t?.wordId]?.cat === 'link';
    for (let i = 0; i < out.length; i++) {
      const t = out[i];
      const w = words[t.wordId];
      const werden = !t.wordId && DE_WERDEN.indexOf(String(t.text).toLowerCase());
      const aux = w && (w.text === 'haben' || w.text === 'sein') && t.person != null && !t.tense ? 'past' : werden !== false && werden >= 0 ? 'fut' : null;
      if (!aux) continue;
      for (let j = i + 1; j < out.length && !isLink(out[j]); j++) {
        const u = out[j];
        const hit = aux === 'past' ? u.pp : (u.inf && words[u.wordId]?.forms);
        if (!hit) continue;
        const person = aux === 'fut' ? werden : t.person;
        out[j] = { ...u, person, tense: aux, text: `${t.text} ${u.text}` };
        delete out[j].pp; delete out[j].inf;
        out.splice(i, 1);
        i--;
        break;
      }
    }
    if (negId) out = out.flatMap((t) => (t.neg ? [{ wordId: negId, text: 'nicht', fromKein: true }, { ...t, neg: undefined }] : [t]));
    // "essen" is both the infinitive and the wir / sie form: in a clause with no other
    // conjugated verb ("Morgen essen wir…") it is the verb itself
    let from = 0;
    for (let k = 0; k <= out.length; k++) {
      if (k < out.length && !isLink(out[k])) continue;
      const clause = out.slice(from, k);
      if (!clause.some((t) => words[t.wordId]?.forms && !t.inf)) {
        const v = clause.find((t) => t.inf && words[t.wordId]?.forms);
        if (v) { delete v.inf; if (v.person == null) v.person = 3; }
      }
      from = k + 1;
    }
  }
  if (lang === 'fr') {
    // "pas" typed after the verb (spoken French often drops the "ne"): the negation belongs before it
    let start = 0;
    for (let k = 0; k <= out.length; k++) {
      if (k < out.length && words[out[k]?.wordId]?.cat !== 'link') continue;
      const clause = out.slice(start, k);
      const v = clause.findIndex((t) => words[t.wordId]?.forms && !t.inf);
      const n = clause.findIndex((t) => words[t.wordId]?.neg);
      if (v >= 0 && n > v && !clause.slice(0, v).some((t) => words[t.wordId]?.neg)) {
        const [neg] = out.splice(start + n, 1);
        out.splice(start + v, 0, neg);
      }
      start = k + 1;
    }
    // "ne" … "pas": one negation per clause
    let seen = false;
    out = out.filter((t) => {
      const w = words[t.wordId];
      if (w?.cat === 'link') { seen = false; return true; }
      if (!w?.neg) return true;
      if (seen) return false;
      seen = true;
      return true;
    });
  }
  return out;
}

/** The grammatical person governing token i: the nearest subject before it. */
export function personAt(tokens, words, i) {
  const s = subjectAt(tokens, words, i);
  return s ? s.person : tokens[i]?.person ?? 0;
}

const isAnd = (w) => w?.cat === 'link' && /^(and|e|y)$/i.test(String(w.gloss || w.text).split(' / ')[0].trim());

/**
 * The subject governing token i: the nearest one before it — or two joined by
 * "e / y" ("Marco e Paolo vedono", "io e Giulia andiamo"), which together are
 * plural: noi if one is "io", voi if one is "tu", otherwise loro; masculine
 * unless both are feminine. Returns { person, g, own, at } or null.
 */
export function subjectAt(tokens, words, i) {
  for (let j = i - 1; j >= 0; j--) {
    const w = words[tokens[j]?.wordId];
    if (!w || w.person == null) continue;
    const one = { person: w.person, g: w.gender || G.selfGender || 'm', own: !w.gender, at: j };
    const and = words[tokens[j - 1]?.wordId];
    const other = words[tokens[j - 2]?.wordId];
    if (isAnd(and) && other?.person != null) {
      const ps = [other.person, w.person];
      const person = ps.includes(0) || ps.includes(3) ? 3 : ps.includes(1) || ps.includes(4) ? 4 : 5;
      const gs = [other.gender || G.selfGender || 'm', one.g];
      return { person, g: gs.every((x) => x === 'f') ? 'f' : 'm', own: !other.gender && !w.gender, at: j, pair: true };
    }
    return one;
  }
  return null;
}

/** The shape of a noun in this slot: { det: 'def' | 'indef', pl }. The token's choice wins over the word's own. */
export function nounShape(word, token = {}) {
  if (!word?.nouns) return null;
  return { det: token.det || word.det0 || 'def', pl: token.num ? token.num === 'pl' : !!word.plural };
}

// ------------------------------------------------------------- nouns
const IRREGULAR = { person: 'people', child: 'children', man: 'men', woman: 'women', foot: 'feet', tooth: 'teeth' };
const UNCOUNTABLE = /^(advice|information|news|homework|music|money|bread|milk|water|wine|cheese)$/;
const plural = (w) => IRREGULAR[w] || (/(s|x|z|ch|sh)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`);
const singular = (w) => (/ies$/.test(w) ? `${w.slice(0, -3)}y` : /(ches|shes|xes|sses)$/.test(w) ? w.slice(0, -2) : /s$/.test(w) ? w.slice(0, -1) : w);
// the word that changes: the one before "of" ("points of view"), otherwise the last ("train tickets")
function changeHead(phrase, fn) {
  const ws = phrase.split(' ');
  const k = ws.indexOf('of');
  const at = k > 0 ? k - 1 : ws.length - 1;
  ws[at] = fn(ws[at]);
  return ws.join(' ');
}

/** "a book" as "the books", "some books", "a book" or "the book", following the slot's shape. */
export function englishNoun(word, gloss, token) {
  const shape = nounShape(word, token);
  if (!shape) return gloss;
  const m = gloss.match(/^(a|an|the|some)\s+(.*)$/i);
  let head = m ? m[2] : gloss;
  if (word.plural) head = changeHead(head, singular);
  const mass = UNCOUNTABLE.test(head.split(' ').pop());
  const phrase = shape.pl && !mass ? changeHead(head, plural) : head;
  if (shape.det === 'def') return `the ${phrase}`;
  if (shape.pl || mass) return `some ${phrase}`;
  return `${/^[aeiou]/i.test(phrase) && !/^(uni|eu|one)/i.test(phrase) ? 'an' : 'a'} ${phrase}`;
}

/**
 * What an agreeing word agrees with: { g: 'm' | 'f', pl, with: token index }.
 * Qualities follow the nearest noun before them in the clause; everything
 * else follows its subject. Subjects with no fixed gender (io, tu, yo…) use
 * your own setting.
 */
export function agreeAt(tokens, words, i) {
  const w = words[tokens[i]?.wordId];
  if (w?.cat === 'quality' || tokens[i]?.slot === 'quality') {
    for (let j = i - 1; j >= 0; j--) {
      const o = words[tokens[j]?.wordId];
      if (!o || o.cat === 'link') break;
      if (o.cat === 'thing') return { g: o.gender || 'm', pl: nounShape(o, tokens[j])?.pl ?? !!o.plural, with: j };
    }
    return { g: 'm', pl: false, with: -1 };
  }
  const sub = subjectAt(tokens, words, i);
  if (sub) return { g: sub.g, pl: sub.person >= 3, with: sub.at, own: sub.own };
  const p = tokens[i]?.person ?? 0;
  return { g: G.selfGender || 'm', pl: p >= 3, with: -1, own: true };
}

/**
 * The tense of every token. A clause (split at LINK words) takes its tense
 * from its time word: "ieri" → past, "a quei tempi" → imperfect, "domani" or
 * "oggi" → present. A clause without one inherits the previous clause's tense,
 * so "Ieri ho mangiato… perché tu hai portato…" stays in the past.
 */
export function clauseTenses(tokens, words, start = 'pres') {
  const out = new Array(tokens.length).fill(start);
  let prev = start;
  let i = 0;
  while (i < tokens.length) {
    let j = i + 1;
    while (j < tokens.length && words[tokens[j]?.wordId]?.cat !== 'link') j++;
    // a time word that sets a tense ("ieri", "gestern") wins; then a tense you typed;
    // then a plain time word ("oggi", "morgen") means the present
    let tense = null, plainTime = false;
    for (let k = i; k < j && !tense; k++) {
      const w = words[tokens[k]?.wordId];
      if (w?.cat === 'time') { if (w.tense) tense = w.tense; else plainTime = true; }
    }
    for (let k = i; k < j && !tense; k++) if (tokens[k]?.tense) tense = tokens[k].tense;
    tense = tense || (plainTime ? 'pres' : prev);
    for (let k = i; k < j; k++) out[k] = tense;
    prev = tense;
    i = j;
  }
  out.last = prev;
  return out;
}

/** The form of a word as it appears in this slot. */
export function surface(word, token = {}, person = 0, tense = 'pres', agree = null) {
  if (!word) return '';
  if (word.nouns) {
    const s = nounShape(word, token);
    return word.nouns[s.det][s.pl ? 1 : 0] ?? word.text;
  }
  if (word.agr) {
    const pl = agree ? agree.pl : person >= 3;
    const g = agree ? agree.g : G.selfGender;
    return word.agr[(pl ? 2 : 0) + (g === 'f' ? 1 : 0)] ?? word.text;
  }
  if (word.forms) {
    if (token.inf) return word.text;
    const table = tense !== 'pres' && word.tenses?.[tense] ? word.tenses[tense] : word.forms;
    return table[person] ?? word.text;
  }
  if (word.num) return word.num[person >= 3 ? 1 : 0] ?? word.text;
  return word.text;
}

const opener = (end) => (G.invert && end === '?' ? '¿' : G.invert && end === '!' ? '¡' : '');

/** One segment per token: { text, sep, wordId, index, isVar, cat, slot, gloss }. */
export function sentenceSegments(tokens, words, { capitalize = true, end, tense: startTense = 'pres' } = {}) {
  let segs;
  if (G.lang === 'de') {
    // German: work out every form in the canonical order, then place the words the German way
    const fix = checkOrder(tokens, words);
    const perm = fix ? fix.order : tokens.map((_, k) => k);
    const ctoks = perm.map((k) => tokens[k]);
    const raw = buildSegments(ctoks, words, startTense);
    segs = germanOrder(raw, ctoks, words, end);
    segs.tense = raw.tense;
    segs.forEach((x) => { if (x.index != null) x.index = perm[x.index]; });
  } else {
    segs = buildSegments(tokens, words, startTense);
    if (G.lang === 'fr') { const t = segs.tense; segs = frenchForms(segs, tokens, words); segs.tense = t; }
  }
  const first = segs.find((x) => x.kind === 'word');
  if (first && capitalize) first.text = cap(first.text);
  const open = capitalize && segs.length ? opener(end) : '';
  if (open) segs.unshift({ kind: 'punct', text: open, sep: '' });
  return segs;
}

function buildSegments(tokens, words, startTense) {
  const segs = [];
  const tenses = clauseTenses(tokens, words, startTense);
  tokens.forEach((t, i) => {
    const w = words[t.wordId];
    if (!w) return;
    let sep = segs.length ? ' ' : '';
    if (segs.length && w.cat === 'link' && w.comma) sep = ', ';
    const person = personAt(tokens, words, i);
    const agree = w.agr ? agreeAt(tokens, words, i) : null;
    const text = surface(w, t, person, tenses[i], agree);
    segs.push({
      kind: 'word', text, sep, wordId: w.id, index: i, isVar: !!t.var, cat: w.cat,
      slot: t.slot || w.cat, gloss: w.nouns && w.gloss ? englishNoun(w, w.gloss.split(' / ')[0].replace(/\s*\([^)]*\)/g, '').trim(), t) : (w.gloss || ''), inflected: text.toLowerCase() !== w.text.toLowerCase(),
      tense: tenses[i], person, agree, noun: nounShape(w, t),
    });
  });
  segs.tense = tenses.last;
  return segs;
}

// ---------------------------------------------------------------- French
const FR_VOWEL = /^[aeiouyàâäéèêëîïôöùûüh]/i;

/**
 * French: "ne…pas" wraps the verb (je ne mange pas, je n'ai pas mangé),
 * after it un / une / des / du / de la become de (je ne mange pas de pain),
 * and je / que / de / ne elide before a vowel (j'ai, parce qu'il; si → s'il).
 */
function frenchForms(segs, tokens, words) {
  const drop = new Set();
  let neg = null, wrapped = false;
  segs.forEach((s) => {
    const w = words[s.wordId];
    if (w.cat === 'link') { neg = null; wrapped = false; return; }
    if (w.neg) { neg = s; return; }
    if (neg && !wrapped && w.forms && !tokens[s.index]?.inf) {
      const [head, ...rest] = s.text.split(' ');
      s.text = [`${FR_VOWEL.test(head) ? "n'" : 'ne '}${head}`, 'pas', ...rest].join(' ');
      s.negated = true;
      drop.add(neg);
      wrapped = true;
      return;
    }
    if (wrapped && w.cat === 'thing') {
      const m = s.text.match(/^(?:(?:une|un|des|du|de la)\s+|de l')(.*)$/i);
      if (m) { s.text = `${FR_VOWEL.test(m[1]) ? "d'" : 'de '}${m[1]}`; s.negDe = true; }
    }
  });
  const out = segs.filter((s) => !drop.has(s));
  for (let k = 0; k + 1 < out.length; k++) {
    const a = out[k], b = out[k + 1];
    if (b.sep !== ' ' || !FR_VOWEL.test(b.text)) continue;
    const m = a.text.match(/^(.*?)(je|que|de|ne|si)$/i);
    if (!m || (m[1] && !/[\s']$/.test(m[1]))) continue;
    if (/^si$/i.test(m[2]) && !/^ils?\b/i.test(b.text)) continue;
    a.text = `${m[1]}${m[2].slice(0, -1)}'`;
    b.sep = '';
  }
  return out;
}

// ---------------------------------------------------------------- German
/**
 * German word order, from segments in the canonical order:
 *  main clause      [time | subject] VERB [subject] … middle … [infinitive] [participle]
 *  after deshalb…   deshalb VERB subject … middle … [infinitive] [participle]
 *  after weil…      weil subject … middle … [infinitive] [participle] VERB
 *  yes/no question  VERB subject … middle …?
 * "habe gegessen" / "werde essen" split into the finite verb and the end part,
 * and "nicht" + an indefinite or uncounted object becomes "kein".
 */
function germanOrder(segs, tokens, words, end) {
  const clauses = [];
  let cur = { link: null, segs: [] };
  segs.forEach((s, k) => {
    const w = words[s.wordId];
    if (w.cat === 'link') {
      const pair = words[segs[k - 1]?.wordId]?.cat === 'who' && words[segs[k + 1]?.wordId]?.cat === 'who';
      if (!pair) { if (cur.link || cur.segs.length) clauses.push(cur); cur = { link: s, segs: [] }; return; }
    }
    // a second conjugated verb (or its subject, just before it) starts a new clause
    if (w.forms && !tokens[s.index]?.inf && cur.segs.some((x) => words[x.wordId].forms && !tokens[x.index]?.inf)) {
      const prev = cur.segs[cur.segs.length - 1];
      const moved = prev && words[prev.wordId].cat === 'who' && cur.segs.filter((x) => words[x.wordId].cat === 'who').length > 1 ? cur.segs.pop() : null;
      clauses.push(cur);
      cur = { link: null, segs: moved ? [moved] : [] };
    }
    cur.segs.push(s);
  });
  clauses.push(cur);
  const out = [];
  clauses.forEach((c, ci) => {
    const lw = c.link ? words[c.link.wordId] : null;
    // after a sentence-opening "weil …" clause, the main clause starts with its verb
    const afterSub = !lw && ci > 0 && clauses[ci - 1].link && words[clauses[ci - 1].link.wordId].sub && ci === 1 && !clauses[0].segs.length === false && segs[0] === clauses[0].link;
    const type = afterSub ? 'inv' : !lw ? 'main' : lw.sub ? 'sub' : lw.inv ? 'inv' : 'coord';
    const S = [], I = [], mid = { time: [], freq: [], thing: [], place: [], feeling: [], other: [] };
    let V = null, R = null, N = null;
    // the subject, including a pair ("Marco und Paolo")
    const firstWho = c.segs.findIndex((s) => words[s.wordId].cat === 'who');
    if (firstWho >= 0) {
      S.push(c.segs[firstWho]);
      if (words[c.segs[firstWho + 1]?.wordId]?.cat === 'link' && words[c.segs[firstWho + 2]?.wordId]?.cat === 'who') S.push(c.segs[firstWho + 1], c.segs[firstWho + 2]);
    }
    // a time word or a question word can open the clause; the verb comes right after it
    const front = type !== 'sub' && c.segs[0] && ['time', 'qword'].includes(words[c.segs[0].wordId].cat) ? c.segs[0] : null;
    c.segs.forEach((s) => {
      if (S.includes(s) || s === front) return;
      const w = words[s.wordId];
      if (w.neg) { N = s; return; }
      if (w.forms && tokens[s.index]?.inf) { I.push(s); return; }
      if (w.forms && !V) {
        V = s;
        const [head, ...rest] = s.text.split(' ');
        if (w.split && rest.length) { V = { ...s, text: head }; R = { ...s, text: rest.join(' '), gloss: '', part: 'end' }; }
        return;
      }
      (mid[w.cat] || mid.other).push(s);
    });
    // nicht + ein Kaffee / Brot → kein Kaffee / kein Brot
    if (N) {
      const obj = mid.thing.find((s) => {
        const w = words[s.wordId];
        return (w.nouns && s.noun?.det === 'indef') || (!w.nouns && w.kein);
      });
      if (obj) {
        const w = words[obj.wordId];
        obj.text = w.nouns ? w.nouns.kein[s_pl(obj) ? 1 : 0] : w.kein;
        obj.kein = true;
        N = null;
      }
    }
    if (front && type === 'inv') mid.time.unshift(front);
    const middle = [...mid.time, ...mid.freq, ...mid.thing, ...(N ? [N] : []), ...mid.place, ...mid.feeling, ...mid.other];
    // "hätte … wollen" needs an infinitive; used on its own it's "hätte … gewollt"
    if (R && !I.length && words[V?.wordId]?.cat === 'modal') R.text = { wollen: 'gewollt', können: 'gekonnt', sollen: 'gesollt' }[R.text] || R.text;
    const doubleInf = V && R && I.length && words[V.wordId].cat === 'modal';
    const bracket = [...I, ...(R ? [R] : [])];
    let order;
    if (!V) order = [...(front ? [front] : []), ...S, ...middle, ...bracket];
    else if (type === 'sub') order = [...S, ...(front ? [front] : []), ...middle, ...(doubleInf ? [V, ...bracket] : [...bracket, V])];
    else if (type === 'inv') order = [V, ...S, ...middle, ...bracket];
    else if (end === '?' && ci === 0 && !front) order = [V, ...S, ...middle, ...bracket];
    else if (front) order = [front, V, ...S, ...middle, ...bracket];
    else order = [...S, V, ...middle, ...bracket];
    if (c.link) out.push(c.link);
    if (afterSub && order[0]) order[0].afterSub = true;
    out.push(...order);
  });
  out.forEach((s, k) => {
    const w = words[s.wordId];
    s.sep = k === 0 ? '' : s.afterSub ? ', ' : w?.cat === 'link' && w.comma && !(words[out[k - 1]?.wordId]?.cat === 'who' && words[out[k + 1]?.wordId]?.cat === 'who') ? ', ' : ' ';
  });
  return out;
}
const s_pl = (s) => !!s.noun?.pl;

export const joinSegments = (segs) => segs.map((s) => s.sep + s.text).join('');

// French typography: a thin space before ? and !
export const endMark = (end) => (G.lang === 'fr' && /[?!]/.test(end || '') ? `\u202f${end}` : end || '.');

export function sentenceText(tokens, words, end = '.') {
  const segs = sentenceSegments(tokens, words, { end });
  return segs.length ? joinSegments(segs) + endMark(end) : '';
}

/**
 * A paragraph is sentences glued by joins. A join is either null (full stop,
 * new sentence) or the id of a LINK word ("because", "perché", "porque"…),
 * which fuses two sentences into one.
 */
export function paragraphSegments(parts, joins, words) {
  const segs = [];
  let capNext = true;
  let tense = 'pres';
  parts.forEach((p, pi) => {
    // a sentence with no time word of its own continues the story's timeline
    const ss = sentenceSegments(p.tokens, words, { capitalize: capNext, end: p.end, tense });
    tense = ss.tense;
    ss.forEach((s, k) => {
      s.partIndex = pi;
      if (k === 0 && segs.length) s.sep = ' ';
      segs.push(s);
    });
    if (pi === parts.length - 1) {
      if (ss.length) segs.push({ kind: 'punct', text: p.end || '.', sep: '' });
      return;
    }
    const jw = joins[pi] ? words[joins[pi]] : null;
    if (!jw) {
      segs.push({ kind: 'punct', text: p.end || '.', sep: '', joinIndex: pi });
      capNext = true;
    } else {
      const comma = jw.comma || jw.joinComma;
      segs.push({ kind: 'join', text: jw.text, sep: comma ? ', ' : ' ', wordId: jw.id, joinIndex: pi, cat: jw.cat, gloss: jw.gloss || '' });
      capNext = false;
    }
  });
  return segs;
}

export const paragraphText = (parts, joins, words) => joinSegments(paragraphSegments(parts, joins, words));

/** The sector a token belongs to (a variable keeps its slot even when its word changes). */
export const slotOf = (token, words) => token.slot || words[token.wordId]?.cat;

/** Every lit star that can fill this token's slot. `orbit` maps sector → word ids. */
export function optionsFor(token, words, orbit) {
  const slot = slotOf(token, words);
  return slot ? orbit[slot] || [] : [];
}

/** How many sentences one template can make: the product of its variables' orbits. */
export function countTokens(tokens, words, orbit) {
  let n = 1;
  for (const t of tokens) if (t.var) n *= Math.max(1, optionsFor(t, words, orbit).length);
  return n;
}

export function countParagraph(parts, joins, words, orbit) {
  let n = 1;
  for (const p of parts) n *= countTokens(p.tokens, words, orbit);
  const joinChoices = 1 + (orbit.link || []).length;
  return n * Math.pow(joinChoices, Math.max(0, parts.length - 1));
}

export function formulaParts(tokens, words, orbit) {
  return tokens.filter((t) => t.var).map((t) => ({ n: Math.max(1, optionsFor(t, words, orbit).length), cat: slotOf(t, words) }));
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export function formatBig(n) {
  if (!Number.isFinite(n)) return '∞';
  if (n < 100000) return Math.round(n).toLocaleString('en-US');
  if (n < 1e15) return compact.format(n);
  const [m, e] = n.toExponential(1).split('e+');
  return `${m}e${e}`;
}

export function pickRandom(list, avoid) {
  if (!list.length) return undefined;
  if (list.length === 1) return list[0];
  let v;
  do { v = list[Math.floor(Math.random() * list.length)]; } while (v === avoid);
  return v;
}
