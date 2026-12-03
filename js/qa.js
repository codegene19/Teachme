// Questions and answers. A question is made from a generated statement: its
// subject becomes "you", and for a where / when question the place or time
// comes out and a question word goes first. The answer is the statement
// itself, said by "I" (or "we" for "you all"). Each language asks its own way:
//   Italian, Spanish  drop the subject     Dove hai mangiato la pizza?
//   French            est-ce que           Où est-ce que tu as mangé la pizza ?
//   German            verb right after     Wo hast du die Pizza gegessen?

import { state, pack } from './store.js';
import { randomSentence } from './generate.js';
import { clauseTenses, sentenceText } from './language.js';
import { englishFor } from './english.js';

const QW = {
  it: { where: 'dove', when: 'quando', yes: null, dropSubject: true },
  es: { where: 'dónde', when: 'cuándo', yes: null, dropSubject: true },
  fr: { where: 'où est-ce que', when: 'quand est-ce que', yes: 'est-ce que', dropSubject: false },
  de: { where: 'wo', when: 'wann', yes: null, dropSubject: false },
};
const EN = { where: 'where', when: 'when' };

const whoOf = (person) => Object.values(state.words).find((w) => w.cat === 'who' && w.person === person && !w.character && w.seed);

/**
 * One question with its answer:
 * { question: { tokens, words }, questionText, questionEnglish, answer: { tokens, end }, askPerson, answerPerson, kind }.
 * `words` includes the question word, which isn't a star.
 */
export function makeQuestion() {
  const lang = state.pack;
  const Q = QW[lang];
  if (!Q) return null;
  const words = state.words;
  for (let k = 0; k < 80; k++) {
    const s = randomSentence({ statementsOnly: true });
    if (!s) return null;
    const T = s.tokens;
    // one clause, one subject, a conjugated verb
    if (T.some((t) => words[t.wordId]?.cat === 'link')) continue;
    const si = T.findIndex((t) => words[t.wordId]?.cat === 'who');
    if (si < 0 || T.filter((t) => words[t.wordId]?.cat === 'who').length > 1) continue;
    const vi = T.findIndex((t) => words[t.wordId]?.forms && !t.inf);
    if (vi < 0) continue;
    const plural = Math.random() < 0.3;
    const answerWho = whoOf(plural ? 3 : 0), askWho = whoOf(plural ? 4 : 1);
    if (!answerWho || !askWho) continue;
    const tense = clauseTenses(T, words)[vi];
    // what to ask: where (a place), when (a time word), or yes / no
    const pi = T.findIndex((t) => words[t.wordId]?.cat === 'place');
    const ti = T.findIndex((t) => words[t.wordId]?.cat === 'time');
    const r = Math.random();
    const kind = pi >= 0 && r < 0.4 ? 'where' : ti >= 0 && r < 0.75 ? 'when' : 'yes';
    const answer = { tokens: T.map((t, i) => (i === si ? { ...t, wordId: answerWho.id } : { ...t })), end: '.' };
    // the question: subject → you; the asked word out; the tense kept on the verb
    const qid = `__q-${kind}`;
    const qword = kind === 'yes' ? Q.yes : Q[kind];
    const qWords = { ...words, ...(qword ? { [qid]: { id: qid, text: qword, cat: 'qword', gloss: EN[kind] || '' } } : {}) };
    const skip = kind === 'where' ? pi : kind === 'when' ? ti : -1;
    const base = T.map((t, i) => ({ ...t, ...(i === si ? { wordId: askWho.id } : {}), ...(i === vi ? { tense, person: askWho.person } : {}) }))
      .filter((_, i) => i !== skip);
    // a time word that opened the statement goes to the end of the question
    const times = base.filter((t) => words[t.wordId]?.cat === 'time');
    const ordered = lang === 'de' ? base : [...base.filter((t) => words[t.wordId]?.cat !== 'time'), ...times];
    const withSubject = [...(qword ? [{ wordId: qid }] : []), ...ordered];
    const shown = Q.dropSubject ? withSubject.filter((t) => t.wordId !== askWho.id) : withSubject;
    const questionText = sentenceText(shown, qWords, '?');
    if (!questionText || /\s{2,}/.test(questionText)) continue;
    return {
      kind,
      question: { tokens: shown, words: qWords },
      questionText,
      // English is asked with the subject in place ("Where did you eat…?")
      questionEnglish: englishFor([...(kind !== 'yes' ? [{ wordId: qid }] : []), ...ordered], { ...qWords, ...(kind !== 'yes' ? { [qid]: { id: qid, text: EN[kind], cat: 'qword', gloss: EN[kind] } } : {}) }, '?'),
      answer,
      answerWho,
      askWho,
      lang: pack()?.id,
    };
  }
  return null;
}
