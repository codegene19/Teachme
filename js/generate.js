// Generators: fresh sentences and short stories built from the patterns of
// every level you have reached, filled with the stars you have lit.

import { state, derived, blueprints, resolveBlueprint } from './store.js';
import { optionsFor, pickRandom, slotOf } from './language.js';

/** Patterns you can build right now, favouring the newest (most complex) ones. */
function patterns({ statementsOnly = false, withTime = false } = {}) {
  const all = blueprints()
    .filter((bp) => (!statementsOnly || bp.end === '.') && resolveBlueprint(bp))
    .map((bp) => ({ bp, weight: Math.pow(bp.l || 1, 1.3) }));
  // stories that move through time need a time slot in every sentence
  const timed = withTime ? all.filter((x) => x.bp.pattern.includes('[time]')) : [];
  return timed.length ? timed : all;
}

function weighted(list) {
  const total = list.reduce((s, x) => s + x.weight, 0);
  let r = Math.random() * total;
  for (const x of list) { r -= x.weight; if (r <= 0) return x.bp; }
  return list[list.length - 1]?.bp;
}

const tenseOf = (id) => state.words[id]?.tense || 'pres';

// Where each kind of thing plausibly happens. Places tagged 'any' (here, there) always fit.
const SCENES = {
  drink: 'home cafe outdoor city travel shop', dish: 'home cafe travel city', food: 'home cafe outdoor city travel shop',
  book: 'home library cafe station travel', letter: 'home work', menu: 'cafe', tale: 'home library', lesson: 'home library work',
  lang: 'home library travel work', watch: 'home city cafe travel outdoor', listen: 'home cafe city outdoor gym', song: 'home cafe city outdoor gym',
  time: 'home work', money: 'home work shop city', item: 'home work shop city station', keys: 'home work city station',
  gift: 'home shop city', container: 'home work shop city station travel',
  vehicle: 'city home travel shop', service: 'station city travel', cab: 'station city travel home',
  house: 'city travel', room: 'home travel city', furniture: 'home cafe shop', place: 'city travel',
  ticket: 'station city travel home', bill: 'cafe city travel', event: 'work home city cafe', meeting: 'work city',
  trip: 'home work travel', errand: 'home shop city', person: 'home cafe city outdoor travel work station gym',
  advice: 'home work cafe library', name: 'home work city', way: 'city travel station', thread: 'home work cafe',
  idea: 'home work cafe city', view: 'home work cafe', decision: 'home work cafe city', deal: 'work city',
  goal: 'home work cafe city', job: 'work city home', chance: 'work travel city',
  issue: 'home work cafe city', risk: 'work city', situation: 'home work city',
  truth: 'home outdoor travel library', value: 'home outdoor travel', nuance: 'home library work',
};
// Which kinds of thing each describing word suits (keyed by its English meaning).
const QUALITY_FITS = {
  new: 'item keys gift container vehicle furniture room house book watch listen song idea job', old: 'item keys container vehicle furniture room house book person place',
  hot: 'dish drink room house', cold: 'dish drink room house',
  good: 'food dish drink idea book tale watch listen song chance person advice job deal',
  expensive: 'item gift container vehicle furniture food dish drink ticket bill room house trip book', cheap: 'item gift container vehicle furniture food dish drink ticket room house trip book',
  small: 'item gift container room house furniture vehicle food dish', big: 'item gift container room house furniture vehicle dish issue',
  beautiful: 'item gift container room house furniture book tale watch listen song trip place person', pretty: 'item gift container room house furniture book tale watch listen song trip place person',
  red: 'item container vehicle drink book', Italian: 'food dish drink book watch listen song person tale',
  long: 'book letter tale watch listen song trip lesson time meeting way', important: 'advice idea decision issue risk situation goal lesson event meeting person job letter',
  difficult: 'decision issue situation lesson lang goal job',
};
// …and, within a kind, only these meanings (hot coffee but not hot wine; red wine; a long film, not a long photo)
const QUALITY_ONLY = {
  hot: { drink: /coffee|tea|milk/ }, cold: { drink: /water|beer|milk|wine/ }, red: { drink: /wine/ },
  Italian: { drink: /wine|coffee/, watch: /film/ }, long: { watch: /film/ }, good: { drink: /wine|coffee|beer/ },
  difficult: { goal: /goal|experience/ },
};
const suits = (quality, thing) => {
  if (!thing?.kind) return true;
  if (!(QUALITY_FITS[quality.gloss] || '').split(' ').includes(thing.kind)) return false;
  const only = QUALITY_ONLY[quality.gloss]?.[thing.kind];
  return !only || only.test(thing.gloss || '');
};

const fitsScene = (kind, place) => !kind || !place.scene || place.scene === 'any' || (SCENES[kind] || '').split(' ').includes(place.scene);

/**
 * One random sentence. `who` keeps the subject; `tense` keeps every time word
 * in the same tense family, so a story stays in one timeline.
 */
export function randomSentence({ who = null, tense = null, statementsOnly = false, place = null, cast = null, withTime = false, noShapes = false } = {}) {
  const list = patterns({ statementsOnly, withTime });
  if (!list.length) return null;
  const bp = weighted(list);
  const r = resolveBlueprint(bp);
  const W = state.words;
  const things = derived.orbit.thing || [];
  // a verb is usable only if at least one lit thing makes sense after it
  const usable = (id) => !W[id].obj || things.some((t) => W[id].obj.includes(W[t].kind));
  let firstWho = true;
  const tokens = [];
  r.tokens.forEach((t, ti) => {
    if (!t.var) { tokens.push({ ...t }); return; }
    let opts = optionsFor(t, W, derived.orbit);
    const slot = slotOf(t, W);
    // a noun followed by a describing word must be one that some lit describing word suits
    if (slot === 'thing' && r.tokens[ti + 1] && slotOf(r.tokens[ti + 1], W) === 'quality') {
      const qs = (derived.orbit.quality || []).map((id) => W[id]);
      const describable = opts.filter((id) => qs.some((q) => suits(q, W[id])));
      if (describable.length) opts = describable;
    }
    const prev = W[tokens[tokens.length - 1]?.wordId];
    if (slot === 'action') {
      // after "voglio / posso…" the second verb is a real action, not another modal
      if (prev?.cat === 'modal') opts = opts.filter((id) => W[id].cat !== 'modal');
      if (prev?.acts) opts = opts.filter((id) => prev.acts.includes(W[id].text));
      opts = opts.filter(usable);
    }
    if (slot === 'thing') {
      // the object must suit the nearest verb before it in this clause
      let verb = null;
      for (let j = tokens.length - 1; j >= 0 && !verb; j--) {
        const w = W[tokens[j].wordId];
        if (w?.cat === 'link') break;
        if (w?.obj) verb = w;
      }
      if (verb) {
        const fit = opts.filter((id) => verb.obj.includes(W[id].kind));
        if (fit.length) opts = fit;
      }
    }
    if (slot === 'quality') {
      // the describing word must suit the noun it follows (hot coffee, not hot keys)
      const thing = W[tokens[tokens.length - 1]?.wordId];
      const fit = opts.filter((id) => suits(W[id], thing));
      if (fit.length) opts = fit;
    }
    if (slot === 'place' && place && opts.includes(place)) opts = [place];
    else if (slot === 'place') {
      // the place must suit the thing in this clause (a ticket at the station, not at the gym)
      let thing = null;
      for (let j = tokens.length - 1; j >= 0 && !thing; j--) {
        const w = W[tokens[j].wordId];
        if (w?.cat === 'link') break;
        if (w?.cat === 'thing') thing = w;
      }
      if (thing) {
        const fit = opts.filter((id) => fitsScene(thing.kind, W[id]));
        if (fit.length) opts = fit;
      }
    }
    if (!opts.length) opts = optionsFor(t, W, derived.orbit);
    let pick = pickRandom(opts);
    if (slot === 'who' && firstWho && who && opts.includes(who)) pick = who;
    // a second subject in the same sentence is someone else
    if (slot === 'who' && !firstWho && opts.length > 1) {
      const first = tokens.find((x) => W[x.wordId]?.cat === 'who')?.wordId;
      const others = (cast || []).filter((id) => id !== first && opts.includes(id));
      pick = pickRandom(others.length ? others : opts.filter((id) => id !== first));
    }
    if (slot === 'who') firstWho = false;
    if (slot === 'time' && tense) {
      const same = opts.filter((id) => tenseOf(id) === tense && (tense !== 'pres' || state.words[id].cat === 'time'));
      if (same.length) pick = pickRandom(same);
    }
    const tok = { ...t, wordId: pick || t.wordId };
    // nouns come as one or many, with "the" or "a / some"
    if (W[tok.wordId]?.nouns && !noShapes) {
      if (Math.random() < 0.35) tok.num = 'pl';
      if (Math.random() < 0.3) tok.det = W[tok.wordId].det0 === 'def' ? 'indef' : 'def';
    }
    tokens.push(tok);
  });
  return { tokens, end: r.end, name: bp.name };
}

export const canGenerate = () => patterns().length > 0;

/** A short story: one subject, one timeline, sentences joined by your bridge words. */
export function randomStory(length = 3) {
  if (!canGenerate()) return null;
  const whos = derived.orbit.who || [];
  const who = pickRandom(whos);
  const times = derived.orbit.time || [];
  const withTense = times.filter((id) => tenseOf(id) !== 'pres');
  const tense = withTense.length && Math.random() < 0.65 ? tenseOf(pickRandom(withTense)) : 'pres';
  const parts = [];
  for (let i = 0; i < length; i++) {
    const s = randomSentence({ who: i === 0 || Math.random() < 0.6 ? who : null, tense, statementsOnly: true });
    if (s) parts.push({ tokens: s.tokens, end: s.end, name: s.name });
  }
  // join two sentences with a bridge word only when neither already has one, so nothing runs on
  const links = derived.orbit.link || [];
  const hasLink = (p) => p.tokens.some((t) => state.words[t.wordId]?.cat === 'link');
  const joins = [];
  parts.slice(1).forEach((p, i) => {
    const free = links.length && !hasLink(p) && !hasLink(parts[i]) && !joins[i - 1];
    joins.push(free && Math.random() < 0.6 ? pickRandom(links) : null);
  });
  return { parts, joins };
}

const ARC = { arc: ['past', 'pres', 'fut'], past: ['past'], pres: ['pres'], fut: ['fut'] };

/**
 * Story mode: your characters, in one setting, along a timeline
 * ("arc" = yesterday → today → tomorrow). Each sentence's subject is one of
 * the characters; a second subject in the same sentence is another one.
 */
export function storySentence({ cast = [], place = null, timeline = 'arc', length = 5 } = {}, i = 0) {
  const times = derived.orbit.time || [];
  const phases = ARC[timeline].filter((t) => times.some((id) => tenseOf(id) === t));
  const phase = phases.length ? phases[Math.min(phases.length - 1, Math.floor((i * phases.length) / length))] : null;
  const s = randomSentence({ who: cast[i % cast.length], tense: phase, place, cast, statementsOnly: true, withTime: !!phase });
  return s ? { tokens: s.tokens, end: s.end, name: s.name } : null;
}

const linkOf = (p) => p.tokens.some((t) => state.words[t.wordId]?.cat === 'link');

/** A bridge word between two sentences, now and then, when neither has one already. */
export function storyJoin(prev, next, lastJoin = null) {
  const links = derived.orbit.link || [];
  return links.length && !linkOf(prev) && !linkOf(next) && !lastJoin && Math.random() < 0.45 ? pickRandom(links) : null;
}

/**
 * Two different ways the story could go next: different actions (and, when
 * the setting is open, different places), so the choice means something.
 */
export function storyChoices(opts, i) {
  const a = storySentence(opts, i);
  if (!a) return [];
  const key = (s) => s.tokens.filter((t) => ['action', 'thing', 'place'].includes(state.words[t.wordId]?.cat)).map((t) => t.wordId);
  const ka = key(a);
  let best = null;
  for (let k = 0; k < 40; k++) {
    const b = storySentence(opts, i);
    if (!b) break;
    const kb = key(b);
    const diff = kb.filter((id) => !ka.includes(id)).length;
    if (!best || diff > best.diff) best = { s: b, diff };
    if (diff >= 2) break;
  }
  return best && best.diff > 0 ? [a, best.s] : [a];
}

export function characterStory(opts = {}) {
  if (!canGenerate() || !opts.cast?.length) return null;
  const length = opts.length || 5;
  const parts = [];
  for (let i = 0; i < length; i++) {
    const s = storySentence({ ...opts, length }, i);
    if (s) parts.push(s);
  }
  const joins = [];
  parts.slice(1).forEach((p, i) => joins.push(storyJoin(parts[i], p, joins[i - 1])));
  return { parts, joins };
}
