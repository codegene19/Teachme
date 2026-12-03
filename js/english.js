// English for a generated sentence, used as the prompt in translation
// challenges. It follows the same structure the grammar engine builds:
// the subject's person, each clause's tense, negation, modal + infinitive,
// and English adverb order ("I always eat", "I am always happy").

import { personAt, clauseTenses, englishNoun, canonicalTokens } from './language.js';

const PAST = {
  have: 'had', eat: 'ate', drink: 'drank', take: 'took', buy: 'bought', make: 'made', see: 'saw', find: 'found',
  bring: 'brought', read: 'read', write: 'wrote', meet: 'met', sell: 'sold', sing: 'sang', lose: 'lost', choose: 'chose',
  give: 'gave', tell: 'told', know: 'knew', understand: 'understood', build: 'built', overcome: 'overcame', forget: 'forgot',
  pay: 'paid', get: 'got', stand: 'stood', think: 'thought', prefer: 'preferred', do: 'did', go: 'went', come: 'came',
};
const PP = {
  eat: 'eaten', drink: 'drunk', take: 'taken', see: 'seen', write: 'written', choose: 'chosen', give: 'given', know: 'known',
  forget: 'forgotten', sing: 'sung', overcome: 'overcome', be: 'been', do: 'done', go: 'gone',
};
const past = (v) => PAST[v] || (v.endsWith('e') ? `${v}d` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ied` : `${v}ed`);
const pp = (v) => PP[v] || past(v);
const third = (v) => (v === 'have' ? 'has' : /(s|sh|ch|x|z|o)$/.test(v) ? `${v}es` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ies` : `${v}s`);

export { englishNoun };

/** "take / have" → "take"; "give (as a gift)" → "give"; "you (formal)" → "you". */
export const cleanGloss = (g) => String(g || '').split(' / ')[0].replace(/\s*\([^)]*\)/g, '').trim();

// Verbs that take an infinitive after them, and how.
const TO_INF = new Set(['want', 'prefer', 'need', 'would like']);
// States read as plain past in the imperfect ("I was", "I had"), actions as "used to".
const STATIVE = new Set(['have', 'want', 'need', 'know', 'prefer', 'like', 'love', 'understand', 'remember', 'have to', 'know how to']);
const AUX = /^(will|can|cannot|could|should|would|must|did|do|does|am|is|are|was|were|has|have|had)( not)?\b/;

/** "always" goes after a helper verb ("will always eat", "is always") and before a plain one ("always eats"). */
function withAdverb(vp, adv) {
  // a lone main verb ("has", "eats") takes the adverb before it; only "be" takes it after
  if (!vp.includes(' ') && !/^(am|is|are|was|were)$/.test(vp)) return `${adv} ${vp}`;
  const m = vp.match(AUX);
  if (!m) return `${adv} ${vp}`;
  return `${m[0]} ${adv}${vp.slice(m[0].length)}`;
}
const CONDITIONAL = new Set(['could', 'should']);

function bePresent(person, you) { return person === 0 ? 'am' : person === 2 && !you ? 'is' : 'are'; }
function bePast(person, you) { return (person === 0 || (person === 2 && !you)) ? 'was' : 'were'; }

/** A finite verb phrase, e.g. ("eat", he, past, negative) → "did not eat". */
function verbPhrase(g, person, tense, neg, you) {
  const isThird = person === 2 && !you;
  const not = neg ? ' not' : '';
  const [head, ...rest] = g.split(' ');
  const tail = rest.length ? ` ${rest.join(' ')}` : '';
  switch (g) {
    case 'be':
      if (tense === 'fut') return `will${not} be`;
      return tense === 'pres' ? `${bePresent(person, you)}${not}` : `${bePast(person, you)}${not}`;
    case 'can':
      if (tense === 'fut') return `will${not} be able to`;
      return tense === 'pres' ? (neg ? 'cannot' : 'can') : `could${not}`;
    case 'must':
      if (tense === 'fut') return `will${not} have to`;
      if (tense === 'pres') return `must${not}`;
      return neg ? 'did not have to' : 'had to';
    case 'be going to':
      if (tense === 'past') return neg ? 'did not go to' : 'went to';
      return tense === 'imp' ? `${bePast(person, you)}${not} going to` : `${bePresent(person, you)}${not} going to`;
    case 'would like':
      return tense === 'past' || tense === 'imp' ? `would${not} have liked` : `would${not} like`;
    case 'could': case 'should':
      return tense === 'past' || tense === 'imp' ? `${g}${not} have` : `${g}${not}`;
    default:
      if (tense === 'fut') return `will${not} ${g}`;
      if (tense === 'imp' && !STATIVE.has(g)) return neg ? `did not use to ${g}` : `used to ${g}`;
      if (tense === 'imp') return neg ? `did not ${g}` : `${past(head)}${tail}`;
      if (tense === 'past') return neg ? `did not ${g}` : `${past(head)}${tail}`;
      if (neg) return `${isThird ? 'does' : 'do'} not ${g}`;
      return `${isThird ? third(head) : head}${tail}`;
  }
}

// ------------------------------------------------------------- questions
const Q_AUX = /^(will|can|cannot|could|should|would|must|did|do|does|am|is|are|was|were|has|have|had)$/;

/**
 * Turn the first clause into an English question: the helper verb goes before
 * the subject ("Will you eat?", "Are you happy?", "Can she come?"), otherwise
 * do / does / did comes in ("Do you have a book?", "Did he eat?"). A question
 * word stays first ("Where did you eat?"); a time word that led the sentence
 * moves to the end ("Did you eat yesterday?").
 */
function askQuestion(out, q) {
  if (q.subjAt < 0 || q.verbAt < 0 || q.subjAt > q.verbAt) return;
  const ws = out[q.verbAt].split(' ');
  let aux, rest;
  // have / has / had are helpers only before a participle ("have eaten"), not in "had to"; a lone "did" is the verb do
  const a = ws.findIndex((x, k) => Q_AUX.test(x) && (!/^(has|have|had|did|do|does)$/.test(x) || (k < ws.length - 1 && ws[k + 1] !== 'to' && !(/^(did|do|does)$/.test(x) && k === ws.length - 1))));
  if (a >= 0) {
    aux = ws[a] === 'cannot' ? 'can' : ws[a];
    rest = [...ws.slice(0, a), ...(ws[a] === 'cannot' ? ['not'] : []), ...ws.slice(a + 1)];
  } else {
    const head = String(q.g || '').split(' ')[0];
    const forms = new Set([head, third(head), past(head), 'used', 'had', 'has']);
    const k = ws.findIndex((x) => forms.has(x));
    rest = ws.slice();
    if (k >= 0) rest[k] = ws[k] === 'used' ? 'use' : /^(had|has)$/.test(ws[k]) ? 'have' : head;
    if (rest.join(' ').includes('went to')) rest = rest.join(' ').replace('went to', 'go to').split(' ');
    aux = q.tense === 'past' || q.tense === 'imp' ? 'did' : q.person === 2 && !q.you ? 'does' : 'do';
  }
  out[q.verbAt] = rest.join(' ');
  // words that came before the subject (not a question word) move to the end of the clause
  const lead = out.slice(q.qAt >= 0 ? q.qAt + 1 : 0, q.subjAt);
  const linkAt = out.findIndex((x, k) => k > q.verbAt && String(x).includes('\u0000'));
  const clauseEnd = linkAt < 0 ? out.length : linkAt;
  const head = q.qAt >= 0 ? out.slice(0, q.qAt + 1) : [];
  const body = [aux, ...out.slice(q.subjAt, clauseEnd), ...lead];
  out.splice(0, clauseEnd, ...head, ...body.filter((x) => x !== ''));
}

/** English for one sentence of tokens. */
export function englishFor(typedTokens, words, end = '.') {
  const tokens = canonicalTokens(typedTokens, words);
  const tenses = clauseTenses(tokens, words);
  const out = [];
  let neg = false;
  let negClause = false;     // a 'not' somewhere in this clause
  let lastModal = null;      // the finite verb before an infinitive
  let verbAt = -1;           // index in `out` of this clause's verb phrase
  let verbIsBe = false;
  let queued = [];           // adverbs waiting for the verb
  // for questions: where the first clause's subject and verb sit in `out`
  const q = { subjAt: -1, verbAt: -1, qAt: -1, g: null, tense: 'pres', person: 0, you: false, done: false };
  const subjectYou = (i) => {
    for (let j = i - 1; j >= 0; j--) {
      const w = words[tokens[j]?.wordId];
      if (w?.person != null) return cleanGloss(w.gloss || w.text).toLowerCase().startsWith('you');
    }
    return false;
  };
  tokens.forEach((t, i) => {
    const w = words[t.wordId];
    if (!w) return;
    let g = cleanGloss(w.gloss || w.text);
    // English picks the verb by its object: do the shopping, take a photo,
    // have dinner, make a decision, pay for the coffee, ask for the bill…
    const obj = tokens.slice(i + 1).map((x) => words[x.wordId]).find((x) => x?.cat === 'thing' || x?.cat === 'link');
    const k = obj?.cat === 'thing' ? obj.kind : null;
    const og = obj?.cat === 'thing' ? obj.gloss || '' : '';
    if (g === 'make') {
      if (k === 'errand') g = 'do';
      else if (k === 'trip' || /photo/.test(og)) g = 'take';
      else if (k === 'event' || k === 'meeting') g = 'have';
    }
    if (g === 'lose' && (k === 'service' || k === 'cab' || /train|bus|flight|plane/.test(og))) g = 'miss';
    if (g === 'watch' && /photo|picture|map/.test(og)) g = 'look at';
    if (g === 'take') {
      if (['food', 'dish', 'drink'].includes(k)) g = 'have';
      else if (k === 'decision') g = 'make';
      else if (k === 'ticket') g = 'get';
    }
    if (g === 'pay' && k && k !== 'bill') g = 'pay for';
    if (g === 'order' && ['bill', 'advice', 'info', 'service', 'cab'].includes(k)) g = 'ask for';
    if (w.cat === 'qword') { q.qAt = out.length; out.push(g); return; }
    if (w.cat === 'link') {
      q.done = true;
      // German puts a comma before weil / dass…; English doesn't
      out.push(`${(w.comma || w.joinComma) && !w.sub ? ',' : ''}\u0000${g}`);
      neg = false; negClause = false; lastModal = null; verbAt = -1; verbIsBe = false; queued = [];
      return;
    }
    if (w.cat === 'core' && g === 'not') { neg = true; negClause = true; return; }
    if (w.cat === 'freq') {
      if (verbAt < 0) queued.push(g);
      else out[verbAt] = withAdverb(out[verbAt], g);
      return;
    }
    if (w.forms && t.inf) {
      const base = lastModal && CONDITIONAL.has(lastModal.g) && lastModal.pastish
        ? (() => { const [h, ...r] = g.split(' '); return [pp(h), ...r].join(' '); })()
        : g;
      out.push(lastModal && TO_INF.has(lastModal.g) ? `to ${base}` : base);
      lastModal = null;
      return;
    }
    if (w.forms) {
      const person = personAt(tokens, words, i);
      const vp = verbPhrase(g, person, tenses[i], neg, subjectYou(i));
      neg = false;
      verbIsBe = g === 'be';
      const withAdverbs = queued.length ? withAdverb(vp, queued.join(' ')) : vp;
      queued = [];
      verbAt = out.length;
      if (!q.done && q.verbAt < 0) Object.assign(q, { verbAt: out.length, g, tense: tenses[i], person, you: subjectYou(i) });
      out.push(withAdverbs);
      lastModal = { g, pastish: tenses[i] === 'past' || tenses[i] === 'imp' };
      return;
    }
    if (w.nouns) g = englishNoun(w, g, t);
    // after a negative: "I do not eat bread", "I do not have any books"
    if (w.cat === 'thing' && negClause) g = g.replace(/^some (\S+s\b)/, 'any $1').replace(/^some /, '');
    // English puts the describing word before the noun: "a new house", "an old car"
    if (w.cat === 'quality') {
      for (let j = out.length - 1; j >= 0; j--) {
        const m = out[j].match(/^(a|an|the|some)\s+(.*)$/i);
        if (words[tokens[i - 1]?.wordId]?.cat !== 'thing') break;
        if (m) {
          const art = /^(a|an)$/i.test(m[1]) ? (/^[aeiou]/i.test(g) ? 'an' : 'a') : m[1];
          out[j] = `${art} ${g} ${m[2]}`;
        } else out[j] = `${g} ${out[j]}`;
        return;
      }
    }
    if (w.cat === 'who' && !q.done && q.subjAt < 0) q.subjAt = out.length;
    out.push(g);
  });
  if (end === '?') askQuestion(out, q);
  let text = out.join(' ').replace(/ ,\u0000/g, ', ').replace(/\u0000/g, '');
  text = text.charAt(0).toUpperCase() + text.slice(1);
  return `${text}${end || '.'}`;
}
