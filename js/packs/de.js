// Deutsch — the most-used words, from galaxy A1 out to C2.
//
//  - verbs carry Präsens, Perfekt, Präteritum and Futur. Perfekt and Futur
//    are two words ("habe gegessen", "werde essen"): language.js puts the
//    finite verb second and the rest at the end of the clause;
//  - the verb comes second in a main clause (Heute esse ich…), last after
//    weil / dass / wenn… (sub), and straight after deshalb / also… (inv);
//  - things are objects, so their articles are accusative (einen Kaffee);
//  - "nicht" becomes "kein" before an indefinite or uncounted noun;
//  - feelings are predicate adjectives, which don't change in German;
//  - no describing-word slot: German adjectives go before the noun, declined.

import { de, P } from './conjugate.js';

const w = (t, c, en, x = {}) => ({ t, c, en, ...x });
const V = (t, c, en, conj, x = {}) => ({ t, c, en, ...conj, ...x });
const a = (t, en) => ({ t, c: 'feeling', en });
const T = (t, en, tense) => ({ t, c: 'time', en, ...(tense ? { tense } : {}) });
const L = (t, en, x = {}) => ({ t, c: 'link', en, ...x });

const HAETTE = P('hätte|hättest|hätte|hätten|hättet|hätten');
// modals: the past is the Präteritum ("wollte"); no Futur (the present does it: "Morgen will ich…")
const MODAL = (pres, praet) => de('x', { pres: P(pres), imp: P(praet), pastPraet: true, futPres: true });
// polite Konjunktiv: "möchte" now, "hätte … wollen" in the past (the modal infinitive goes to the end)
const KONJ = (pres, modalInf) => ({ f: P(pres), ft: { past: HAETTE.map((h) => `${h} ${modalInf}`), imp: HAETTE.map((h) => `${h} ${modalInf}`), fut: P(pres) }, split: true });
const SEIN = { f: P('bin|bist|ist|sind|seid|sind'), ft: { past: P('war|warst|war|waren|wart|waren'), imp: P('war|warst|war|waren|wart|waren'), fut: P('werde sein|wirst sein|wird sein|werden sein|werdet sein|werden sein') }, split: true, pp: 'gewesen' };

export default {
  id: 'de',
  name: 'Deutsch',
  english: 'German',
  voice: 'de-DE',
  invert: false,
  persons: ['ich', 'du', 'er / sie', 'wir', 'ihr', 'sie'],
  tenseNames: { pres: 'Präsens', past: 'Perfekt', imp: 'Präteritum', fut: 'Futur' },
  hello: 'Hallo! Ich will einen Kaffee.',
  levels: [
    // ------------------------------------------------------------ A1
    {
      cefr: 'A1', name: 'First Light', native: 'Erstes Licht', goal: 'Say what you want and what you have.',
      words: [
        w('ich', 'who', 'I', { p: 0 }),
        V('wollen', 'modal', 'want', MODAL('will|willst|will|wollen|wollt|wollen', 'wollte|wolltest|wollte|wollten|wolltet|wollten'), { also: ['action'] }),
        w('einen Kaffee', 'thing', 'a coffee'),
        w('du', 'who', 'you', { p: 1 }),
        V('haben', 'action', 'have', de('haben', { pres: P('habe|hast|hat|haben|habt|haben'), imp: P('hatte|hattest|hatte|hatten|hattet|hatten'), pp: 'gehabt', pastPraet: true })),
        w('eine Pizza', 'thing', 'a pizza'),
        w('Wasser', 'thing', 'water'),
        w('Brot', 'thing', 'bread'),
        w('nicht', 'core', 'not', { neg: true }),
        w('einen Apfel', 'thing', 'an apple'), w('Milch', 'thing', 'milk'), w('Wein', 'thing', 'wine'),
        w('einen Tee', 'thing', 'a tea'), w('Käse', 'thing', 'cheese'),
      ],
      patterns: [
        { id: 'first-light', name: 'First Light', pattern: '[who] [action] [thing]', end: '.' },
        { id: 'refusal', name: 'The Refusal', pattern: '[who] nicht [action] [thing]', end: '.' },
      ],
    },
    {
      cefr: 'A1', name: 'Voices', native: 'Die Stimmen', goal: 'Change the subject — watch the verb change with it.',
      words: [
        w('er', 'who', 'he', { p: 2 }),
        w('sie', 'who', 'she', { p: 2, key: 'sie-sie' }),
        w('wir', 'who', 'we', { p: 3 }),
        w('ihr', 'who', 'you all', { p: 4 }),
        w('sie', 'who', 'they', { p: 5, key: 'sie-pl' }),
        w('ein Buch', 'thing', 'a book'),
        w('Zeit', 'thing', 'time'),
        w('Geld', 'thing', 'money'),
        w('ein Auto', 'thing', 'a car'), w('ein Handy', 'thing', 'a phone'), w('die Schlüssel', 'thing', 'the keys'),
        w('einen Job', 'thing', 'a job'), w('ein Haus', 'thing', 'a house'),
      ],
      patterns: [{ id: 'curiosity', name: 'Curiosity', pattern: '[who] [action] [thing]', end: '?' }],
    },
    {
      cefr: 'A1', name: 'Moods', native: 'Die Stimmungen', goal: 'Say how people feel with “sein”.',
      words: [
        V('sein', 'core', 'be', SEIN),
        a('glücklich', 'happy'), a('traurig', 'sad'), a('nett', 'kind'), a('stark', 'strong'), a('spät dran', 'late'), a('im Urlaub', 'on holiday'),
        a('klug', 'clever'), a('jung', 'young'), a('elegant', 'elegant'), a('in Eile', 'in a hurry'),
        a('müde', 'tired'), a('zufrieden', 'glad'), a('bereit', 'ready'),
      ],
      patterns: [
        { id: 'inner-weather', name: 'Inner Weather', pattern: '[who] sein [feeling]', end: '.' },
        { id: 'clouded', name: 'Clouded', pattern: '[who] nicht sein [feeling]', end: '.' },
      ],
    },
    {
      cefr: 'A1', name: 'Daily Orbit', native: 'Jeden Tag', goal: 'Everyday actions, and when they happen.',
      words: [
        V('essen', 'action', 'eat', de('essen', { pres: P('esse|isst|isst|essen|esst|essen'), praet: 'aß', pp: 'gegessen' })),
        V('trinken', 'action', 'drink', de('trinken', { praet: 'trank', pp: 'getrunken' })),
        V('nehmen', 'action', 'take / have', de('nehmen', { pres: P('nehme|nimmst|nimmt|nehmen|nehmt|nehmen'), praet: 'nahm', pp: 'genommen' })),
        V('kaufen', 'action', 'buy', de('kaufen')),
        T('jetzt', 'now'), T('heute', 'today'), T('morgen', 'tomorrow'), T('heute Abend', 'tonight'), T('jeden Tag', 'every day'),
        V('schreiben', 'action', 'write', de('schreiben', { praet: 'schrieb', pp: 'geschrieben' })),
        V('öffnen', 'action', 'open', de('öffnen')),
        V('schließen', 'action', 'close', de('schließen', { praet: 'schloss', pp: 'geschlossen' })),
        V('putzen', 'action', 'clean', de('putzen')),
        w('einen Brief', 'thing', 'a letter'),
        T('heute Morgen', 'this morning'), T('bald', 'soon'), T('mittags', 'at noon'),
      ],
      patterns: [{ id: 'clockwork', name: 'Clockwork', pattern: '[who] [action] [thing] [time]', end: '.' }],
    },
    {
      cefr: 'A1', name: 'Possibility', native: 'Die Möglichkeiten', goal: 'Can, must, want + a verb at the end.',
      words: [
        V('können', 'modal', 'can', MODAL('kann|kannst|kann|können|könnt|können', 'konnte|konntest|konnte|konnten|konntet|konnten')),
        V('müssen', 'modal', 'must', MODAL('muss|musst|muss|müssen|müsst|müssen', 'musste|musstest|musste|mussten|musstet|mussten')),
        V('machen', 'action', 'make / do', de('machen')),
        V('sehen', 'action', 'see', de('sehen', { pres: P('sehe|siehst|sieht|sehen|seht|sehen'), praet: 'sah', pp: 'gesehen' })),
        V('suchen', 'action', 'look for', de('suchen')),
        w('einen Film', 'thing', 'a film'), w('den Zug', 'thing', 'the train'), w('das Abendessen', 'thing', 'dinner'),
        V('rufen', 'action', 'call', de('rufen', { praet: 'rief', pp: 'gerufen' })),
        V('treffen', 'action', 'meet', de('treffen', { pres: P('treffe|triffst|trifft|treffen|trefft|treffen'), praet: 'traf', pp: 'getroffen' })),
        V('verkaufen', 'action', 'sell', de('verkaufen')),
        w('ein Geschenk', 'thing', 'a present'), w('einen Regenschirm', 'thing', 'an umbrella'),
      ],
      patterns: [{ id: 'possibility', name: 'Possibility', pattern: '[who] [modal] [action:inf] [thing] [time]', end: '.' }],
    },
    // ------------------------------------------------------------ A2
    {
      cefr: 'A2', name: 'Coordinates', native: 'Die Orte', goal: 'Say where things happen.',
      words: [
        w('zu Hause', 'place', 'at home'), w('bei der Arbeit', 'place', 'at work'), w('hier', 'place', 'here'), w('dort', 'place', 'there'),
        w('in der Innenstadt', 'place', 'downtown'), w('im Café', 'place', 'at the café'),
        V('lesen', 'action', 'read', de('lesen', { pres: P('lese|liest|liest|lesen|lest|lesen'), praet: 'las', pp: 'gelesen' })),
        V('bringen', 'action', 'bring', de('bringen', { imp: P('brachte|brachtest|brachte|brachten|brachtet|brachten'), pp: 'gebracht' })),
        w('ein Bier', 'thing', 'a beer'),
        w('in der Stadt', 'place', 'in town'), w('im Park', 'place', 'in the park'), w('am Bahnhof', 'place', 'at the station'),
        w('in der Bibliothek', 'place', 'at the library'), w('im Supermarkt', 'place', 'at the supermarket'),
        a('beschäftigt', 'busy'), a('ruhig', 'calm'),
      ],
      patterns: [{ id: 'coordinates', name: 'Coordinates', pattern: '[who] [modal] [action:inf] [thing] [place]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Habits', native: 'Die Gewohnheiten', goal: 'How often: always, often, sometimes.',
      words: [
        w('immer', 'freq', 'always'), w('oft', 'freq', 'often'), w('manchmal', 'freq', 'sometimes'), w('normalerweise', 'freq', 'usually'),
        V('gucken', 'action', 'watch', de('gucken')),
        V('hören', 'action', 'listen to', de('hören')),
        w('Musik', 'thing', 'music'), w('ein Foto', 'thing', 'a photo'),
        w('ab und zu', 'freq', 'now and then'), w('fast immer', 'freq', 'almost always'),
        V('singen', 'action', 'sing', de('singen', { praet: 'sang', pp: 'gesungen' })), V('spielen', 'action', 'play (music)', de('spielen')),
        w('ein Lied', 'thing', 'a song'),
      ],
      patterns: [{ id: 'habits', name: 'Orbit of Habits', pattern: '[who] [action] [freq] [thing] [place]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Bridges', native: 'Die Brücken', goal: 'Join two ideas: and, but, because, so — and watch where the verb goes.',
      words: [
        L('und', 'and'), L('aber', 'but', { comma: true }), L('weil', 'because', { comma: true, sub: true }), L('also', 'so', { comma: true, inv: true }),
        L('wenn', 'when', { comma: true, sub: true }), L('falls', 'if', { comma: true, sub: true }), L('oder', 'or'),
        a('gut gelaunt', 'in a good mood'), a('fit', 'fit'),
        L('sonst', 'or else', { comma: true, inv: true }), L('dann', 'so then', { comma: true, inv: true }),
        L('nachdem', 'after', { comma: true, sub: true }), L('solange', 'as long as', { comma: true, sub: true }),
        a('gehetzt', 'rushing'),
      ],
      patterns: [{ id: 'binary', name: 'Binary Star', pattern: '[who] sein [feeling] [link] [who] [action] [thing]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Wide Field', native: 'Der weite Himmel', goal: 'Long sentences with every piece moving.',
      words: [
        V('bevorzugen', 'action', 'prefer', de('bevorzugen')),
        V('finden', 'action', 'find', de('finden', { praet: 'fand', pp: 'gefunden' })),
        V('erwarten', 'action', 'wait for', de('erwarten')),
        w('einen Freund', 'thing', 'a friend'), w('eine Fahrkarte', 'thing', 'a ticket'), w('ein Eis', 'thing', 'an ice cream'),
        T('später', 'later'), T('am Wochenende', 'at the weekend'), w('am Meer', 'place', 'at the seaside'),
        V('verlieren', 'action', 'lose', de('verlieren', { praet: 'verlor', pp: 'verloren' })),
        V('wählen', 'action', 'choose', de('wählen')),
        V('schenken', 'action', 'give (as a gift)', de('schenken')),
        w('eine Tasche', 'thing', 'a bag'), w('die Zugfahrkarte', 'thing', 'the train ticket'),
        a('wütend', 'angry'),
      ],
      patterns: [{ id: 'wide-field', name: 'Wide Field', pattern: '[who] [modal] [action:inf] [thing] [place] [time]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Yesterday', native: 'Gestern', goal: 'Time words set the tense: swap “heute” for “gestern” and the verb moves into the Perfekt.',
      words: [
        T('gestern', 'yesterday', 'past'), T('gestern Abend', 'last night', 'past'), T('letzte Woche', 'last week', 'past'), T('vor zwei Tagen', 'two days ago', 'past'),
        V('kochen', 'action', 'cook', de('kochen')),
        V('bezahlen', 'action', 'pay', de('bezahlen')),
        V('bestellen', 'action', 'order', de('bestellen')),
        w('die Rechnung', 'thing', 'the bill'), w('das Frühstück', 'thing', 'breakfast'), w('das Mittagessen', 'thing', 'lunch'),
        T('vorgestern', 'the day before yesterday', 'past'), T('letzten Monat', 'last month', 'past'), T('vorhin', 'a moment ago', 'past'),
        w('den Einkauf', 'thing', 'the shopping'), w('die Hausaufgaben', 'thing', 'the homework'),
      ],
      patterns: [{ id: 'yesterday', name: 'Echo of Yesterday', pattern: '[time] [who] [action] [thing]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Tomorrow', native: 'Morgen', goal: 'The future — “nächste Woche” pulls every verb forward.',
      words: [
        T('nächste Woche', 'next week', 'fut'), T('nächstes Jahr', 'next year', 'fut'), T('in zwei Tagen', 'in two days', 'fut'), T('eines Tages', 'one day', 'fut'),
        V('besuchen', 'action', 'visit', de('besuchen')),
        V('lernen', 'action', 'learn', de('lernen')),
        w('das Museum', 'thing', 'the museum'), w('Deutsch', 'thing', 'German'),
        w('im Restaurant', 'place', 'at the restaurant'), w('in Deutschland', 'place', 'in Germany'),
        T('nächsten Monat', 'next month', 'fut'), T('übermorgen', 'the day after tomorrow', 'fut'), T('in Kürze', 'shortly', 'fut'),
        V('buchen', 'action', 'book', de('buchen')),
        w('eine Reise', 'thing', 'a trip'), w('in Berlin', 'place', 'in Berlin'), w('im Ausland', 'place', 'abroad'),
      ],
      patterns: [{ id: 'tomorrow', name: 'Signal from Tomorrow', pattern: '[time] [who] [action] [thing] [place]', end: '.' }],
    },
    // ------------------------------------------------------------ B1
    {
      cefr: 'B1', name: 'Velvet Orbit', native: 'Mit Höflichkeit', goal: 'Polite Konjunktiv: ich möchte, ich könnte, ich sollte — and “hätte … wollen” in the past.',
      words: [
        V('möchten', 'modal', 'would like', KONJ('möchte|möchtest|möchte|möchten|möchtet|möchten', 'wollen'), { also: ['action'] }),
        V('könnten', 'modal', 'could', KONJ('könnte|könntest|könnte|könnten|könntet|könnten', 'können')),
        V('sollten', 'modal', 'should', KONJ('sollte|solltest|sollte|sollten|solltet|sollten', 'sollen')),
        w('einen Tisch', 'thing', 'a table'), w('einen Tipp', 'thing', 'some advice'), w('ein Zimmer', 'thing', 'a room'),
        a('verfügbar', 'available'), a('einverstanden', 'in agreement'),
        w('eine Information', 'thing', 'some information'), w('die Speisekarte', 'thing', 'the menu'), w('einen Termin', 'thing', 'an appointment'),
        a('rechtzeitig da', 'on time'),
      ],
      patterns: [{ id: 'politeness', name: 'Velvet Orbit', pattern: '[who] [modal] [action:inf] [thing] [time]', end: '.' }],
    },
    {
      cefr: 'B1', name: 'Old Light', native: 'Die Erinnerungen', goal: 'The Präteritum: how things used to be.',
      words: [
        T('früher', 'before / used to', 'imp'), T('damals', 'in those days', 'imp'), T('in meiner Jugend', 'when young', 'imp'),
        V('benutzen', 'action', 'use', de('benutzen')),
        V('vergessen', 'action', 'forget', de('vergessen', { pres: P('vergesse|vergisst|vergisst|vergessen|vergesst|vergessen'), praet: 'vergaß', pp: 'vergessen' })),
        V('behalten', 'action', 'remember', de('behalten', { pres: P('behalte|behältst|behält|behalten|behaltet|behalten'), praet: 'behielt', pp: 'behalten' })),
        w('den Namen', 'thing', 'the name'), w('den Weg', 'thing', 'the way'),
        a('geduldig', 'patient'),
        T('einst', 'once / back then', 'imp'), T('zu jener Zeit', 'at that time', 'imp'),
        V('kennen', 'action', 'know (people, places)', de('kennen', { imp: P('kannte|kanntest|kannte|kannten|kanntet|kannten'), pp: 'gekannt' })),
        V('erzählen', 'action', 'tell', de('erzählen')),
        w('die Stadt', 'thing', 'the city'), w('eine Geschichte', 'thing', 'a story'),
        a('überrascht', 'surprised'), a('nervös', 'nervous'),
      ],
      patterns: [{ id: 'memories', name: 'Old Light', pattern: '[time] [who] [action] [freq] [thing]', end: '.' }],
    },
    {
      cefr: 'B1', name: 'Chain of Worlds', native: 'Die Verbindungen', goal: 'Longer links: while, then, even though, however.',
      words: [
        L('während', 'while', { comma: true, sub: true }), L('danach', 'then', { comma: true, inv: true }), L('obwohl', 'even though', { comma: true, sub: true }),
        L('jedoch', 'however', { comma: true, inv: true }), L('außerdem', 'moreover', { comma: true, inv: true }),
        a('schlecht gelaunt', 'in a bad mood'), w('die Lektion', 'thing', 'the lesson'), w('im Büro', 'place', 'at the office'),
        L('stattdessen', 'instead', { comma: true, inv: true }), L('tatsächlich', 'in fact', { comma: true, inv: true }), L('deshalb', 'so', { comma: true, inv: true }),
        w('im Fitnessstudio', 'place', 'at the gym'), a('mürrisch', 'grumpy'),
      ],
      patterns: [{ id: 'chain', name: 'Chain of Worlds', pattern: '[who] [action] [thing] [time] [link] [who] sein [feeling]', end: '.' }],
    },
    // ------------------------------------------------------------ B2
    {
      cefr: 'B2', name: 'Thought Nebula', native: 'Die Ideen', goal: 'Talk about ideas, problems and decisions.',
      words: [
        V('verstehen', 'action', 'understand', de('verstehen', { praet: 'verstand', pp: 'verstanden' })),
        V('erklären', 'action', 'explain', de('erklären')),
        V('lösen', 'action', 'solve', de('lösen')),
        V('besprechen', 'action', 'discuss', de('besprechen', { pres: P('bespreche|besprichst|bespricht|besprechen|besprecht|besprechen'), praet: 'besprach', pp: 'besprochen' })),
        V('entwickeln', 'action', 'develop', de('entwickeln', { pres: P('entwickle|entwickelst|entwickelt|entwickeln|entwickelt|entwickeln') })),
        w('eine Idee', 'thing', 'an idea'), w('das Projekt', 'thing', 'the project'), w('das Problem', 'thing', 'the problem'),
        w('die Lösung', 'thing', 'the solution'), w('eine Entscheidung', 'thing', 'a decision'),
        V('empfehlen', 'action', 'recommend', de('empfehlen', { pres: P('empfehle|empfiehlst|empfiehlt|empfehlen|empfehlt|empfehlen'), praet: 'empfahl', pp: 'empfohlen' })),
        V('organisieren', 'action', 'organise', de('organisieren')),
        w('einen Plan', 'thing', 'a plan'), w('eine Besprechung', 'thing', 'a meeting'), w('das Ergebnis', 'thing', 'the result'),
      ],
      patterns: [{ id: 'ideas', name: 'Thought Nebula', pattern: '[who] [modal] [action:inf] [thing] [link] [who] [action] [thing]', end: '.' }],
    },
    {
      cefr: 'B2', name: 'Fine Structure', native: 'Die Feinheiten', goal: 'Nuance: finally, really, rarely, again.',
      words: [
        w('endlich', 'freq', 'finally'), w('wirklich', 'freq', 'really'), w('selten', 'freq', 'rarely'), w('wieder', 'freq', 'again'),
        w('die Zukunft', 'thing', 'the future'), w('die Wahrheit', 'thing', 'the truth'), w('die Welt', 'thing', 'the world'),
        a('besorgt', 'worried'), a('verantwortlich', 'responsible'),
        w('sofort', 'freq', 'straight away'), w('noch', 'freq', 'still'),
        w('die Freiheit', 'thing', 'freedom'), w('die Natur', 'thing', 'nature'), a('optimistisch', 'optimistic'),
      ],
      patterns: [{ id: 'nuance', name: 'Fine Structure', pattern: '[time] [who] [action] [freq] [thing] [place]', end: '.' }],
    },
    // ------------------------------------------------------------ C1
    {
      cefr: 'C1', name: 'Deep Field', native: 'Das tiefe Feld', goal: 'Challenges, goals and results.',
      words: [
        V('bewältigen', 'action', 'face', de('bewältigen')),
        V('erreichen', 'action', 'reach', de('erreichen')),
        V('bekommen', 'action', 'obtain', de('bekommen', { praet: 'bekam', pp: 'bekommen' })),
        V('verbessern', 'action', 'improve', de('verbessern', { pres: P('verbessere|verbesserst|verbessert|verbessern|verbessert|verbessern') })),
        V('teilen', 'action', 'share', de('teilen')),
        w('eine Herausforderung', 'thing', 'a challenge'), w('ein Ziel', 'thing', 'a goal'), w('die Erfahrung', 'thing', 'the experience'),
        w('den Erfolg', 'thing', 'success'), w('die Situation', 'thing', 'the situation'),
        a('erschöpft', 'worn out'),
        V('überwinden', 'action', 'overcome', de('überwinden', { praet: 'überwand', pp: 'überwunden' })),
        V('leiten', 'action', 'manage', de('leiten')),
        V('bauen', 'action', 'build', de('bauen')),
        w('eine Karriere', 'thing', 'a career'), w('das Risiko', 'thing', 'the risk'),
      ],
      patterns: [{ id: 'deep-field', name: 'Deep Field', pattern: '[time] [who] [modal] [action:inf] [thing] [link] [who] [action] [thing]', end: '.' }],
    },
    {
      cefr: 'C1', name: 'Gravity of Reason', native: 'Die Argumentation', goal: 'Argue: however, therefore, and yet, since.',
      words: [
        L('dennoch', 'however', { comma: true, inv: true }), L('folglich', 'therefore', { comma: true, inv: true }),
        L('und doch', 'and yet', { comma: true, inv: true }), L('da', 'since', { comma: true, sub: true }), L('zumal', 'given that', { comma: true, sub: true }),
        L('im Gegenteil', 'on the contrary', { comma: true, inv: true }),
        a('pünktlich', 'punctual'),
        L('nichtsdestotrotz', 'nonetheless', { comma: true, inv: true }), L('daher', 'consequently', { comma: true, inv: true }),
        a('in Sicherheit', 'safe'),
      ],
      patterns: [{ id: 'reason', name: 'Gravity of Reason', pattern: '[who] sein [feeling] [time] [link] [who] nicht [action] [thing]', end: '.' }],
    },
    // ------------------------------------------------------------ C2
    {
      cefr: 'C2', name: 'Strange Attractor', native: 'Die Redewendungen', goal: 'Idioms that sound native.',
      words: [
        T('im Nachhinein', 'in hindsight', 'past'), T('auf lange Sicht', 'in the long run', 'fut'),
        a('im siebten Himmel', 'over the moon'),
        V('nutzen', 'action', 'seize', de('nutzen')),
        V('vernachlässigen', 'action', 'neglect', de('vernachlässigen')),
        w('die Gelegenheit', 'thing', 'the opportunity'), w('die Details', 'thing', 'the details'),
        V('necken', 'action', 'tease', de('necken')),
        a('niedergeschlagen', 'down in the dumps'), T('aus heiterem Himmel', 'out of the blue'),
        w('den Faden', 'thing', 'the thread (of a talk)'),
      ],
      patterns: [{ id: 'idioms', name: 'Strange Attractor', pattern: '[time] [who] [action] [thing] [link] [who] sein [feeling]', end: '.' }],
    },
    {
      cefr: 'C2', name: 'Far Horizon', native: 'Der ferne Horizont', goal: 'Everything moving at once — the far edge of the language.',
      words: [
        V('hinterfragen', 'action', 'call into question', de('hinterfragen')),
        V('unterschätzen', 'action', 'underestimate', de('unterschätzen')),
        w('einen Kompromiss', 'thing', 'a compromise'), w('die Komplexität', 'thing', 'the complexity'),
        w('die Folgen', 'thing', 'the consequences'), w('den Schein', 'thing', 'appearances'),
        T('letztendlich', 'in the end'), T('inzwischen', 'in the meantime'),
        V('akzeptieren', 'action', 'come to terms with', de('akzeptieren')),
        w('ein Dilemma', 'thing', 'a dilemma'), w('die Nuancen', 'thing', 'the nuances'), w('den Standpunkt', 'thing', 'the point of view'),
      ],
      patterns: [{ id: 'far-horizon', name: 'Far Horizon', pattern: '[time] [who] [modal] [action:inf] [thing] [place] [link] [who] [action] [freq] [thing]', end: '.' }],
    },
  ],
  semantics: { kinds: {}, objects: {} },
  // gender, singular, plural (null = not counted: it never changes, but "kein" still needs the gender)
  nouns: {
    'einen Kaffee': ['m', 'Kaffee', 'Kaffees'], 'eine Pizza': ['f', 'Pizza', 'Pizzas'], Wasser: ['n', 'Wasser', null], Brot: ['n', 'Brot', null],
    'einen Apfel': ['m', 'Apfel', 'Äpfel'], Milch: ['f', 'Milch', null], Wein: ['m', 'Wein', null], 'einen Tee': ['m', 'Tee', 'Tees'], Käse: ['m', 'Käse', null],
    'ein Buch': ['n', 'Buch', 'Bücher'], Zeit: ['f', 'Zeit', null], Geld: ['n', 'Geld', null], 'ein Auto': ['n', 'Auto', 'Autos'],
    'ein Handy': ['n', 'Handy', 'Handys'], 'die Schlüssel': ['m', 'Schlüssel', 'Schlüssel'], 'einen Job': ['m', 'Job', 'Jobs'], 'ein Haus': ['n', 'Haus', 'Häuser'],
    'einen Brief': ['m', 'Brief', 'Briefe'], 'einen Film': ['m', 'Film', 'Filme'], 'den Zug': ['m', 'Zug', 'Züge'], 'das Abendessen': ['n', 'Abendessen', null],
    'ein Geschenk': ['n', 'Geschenk', 'Geschenke'], 'einen Regenschirm': ['m', 'Regenschirm', 'Regenschirme'], 'ein Bier': ['n', 'Bier', 'Biere'],
    Musik: ['f', 'Musik', null], 'ein Foto': ['n', 'Foto', 'Fotos'], 'ein Lied': ['n', 'Lied', 'Lieder'], 'einen Freund': ['m', 'Freund', 'Freunde'],
    'eine Fahrkarte': ['f', 'Fahrkarte', 'Fahrkarten'], 'ein Eis': ['n', 'Eis', 'Eis'], 'eine Tasche': ['f', 'Tasche', 'Taschen'],
    'die Zugfahrkarte': ['f', 'Zugfahrkarte', 'Zugfahrkarten'], 'die Rechnung': ['f', 'Rechnung', 'Rechnungen'], 'das Frühstück': ['n', 'Frühstück', null],
    'das Mittagessen': ['n', 'Mittagessen', null], 'den Einkauf': ['m', 'Einkauf', null], 'die Hausaufgaben': ['p', 'Hausaufgaben', null],
    'das Museum': ['n', 'Museum', 'Museen'], Deutsch: ['n', 'Deutsch', null], 'eine Reise': ['f', 'Reise', 'Reisen'], 'einen Tisch': ['m', 'Tisch', 'Tische'],
    'einen Tipp': ['m', 'Tipp', 'Tipps'], 'ein Zimmer': ['n', 'Zimmer', 'Zimmer'], 'eine Information': ['f', 'Information', 'Informationen'],
    'die Speisekarte': ['f', 'Speisekarte', 'Speisekarten'], 'einen Termin': ['m', 'Termin', 'Termine'], 'den Namen': ['m', 'Namen', 'Namen'],
    'den Weg': ['m', 'Weg', 'Wege'], 'die Stadt': ['f', 'Stadt', 'Städte'], 'eine Geschichte': ['f', 'Geschichte', 'Geschichten'],
    'die Lektion': ['f', 'Lektion', 'Lektionen'], 'eine Idee': ['f', 'Idee', 'Ideen'], 'das Projekt': ['n', 'Projekt', 'Projekte'],
    'das Problem': ['n', 'Problem', 'Probleme'], 'die Lösung': ['f', 'Lösung', 'Lösungen'], 'eine Entscheidung': ['f', 'Entscheidung', 'Entscheidungen'],
    'einen Plan': ['m', 'Plan', 'Pläne'], 'eine Besprechung': ['f', 'Besprechung', 'Besprechungen'], 'das Ergebnis': ['n', 'Ergebnis', 'Ergebnisse'],
    'die Zukunft': ['f', 'Zukunft', null], 'die Wahrheit': ['f', 'Wahrheit', null], 'die Welt': ['f', 'Welt', null],
    'die Freiheit': ['f', 'Freiheit', null], 'die Natur': ['f', 'Natur', null], 'eine Herausforderung': ['f', 'Herausforderung', 'Herausforderungen'],
    'ein Ziel': ['n', 'Ziel', 'Ziele'], 'die Erfahrung': ['f', 'Erfahrung', 'Erfahrungen'], 'den Erfolg': ['m', 'Erfolg', null],
    'die Situation': ['f', 'Situation', 'Situationen'], 'eine Karriere': ['f', 'Karriere', 'Karrieren'], 'das Risiko': ['n', 'Risiko', 'Risiken'],
    'die Gelegenheit': ['f', 'Gelegenheit', 'Gelegenheiten'], 'die Details': ['n', 'Detail', 'Details'], 'den Faden': ['m', 'Faden', 'Fäden'],
    'einen Kompromiss': ['m', 'Kompromiss', 'Kompromisse'], 'die Komplexität': ['f', 'Komplexität', null], 'die Folgen': ['f', 'Folge', 'Folgen'],
    'den Schein': ['m', 'Schein', null], 'ein Dilemma': ['n', 'Dilemma', 'Dilemmas'], 'die Nuancen': ['f', 'Nuance', 'Nuancen'],
    'den Standpunkt': ['m', 'Standpunkt', 'Standpunkte'],
  },
  examples: [
    'Ich will einen Kaffee.', 'Du hast Brot.', 'Ich habe keine Zeit.', 'Wir wollen eine Pizza.', 'Er hat ein Buch.',
    'Sie will Wasser.', 'Habt ihr Geld?', 'Ich bin glücklich.', 'Wir sind spät dran.', 'Du bist nett.', 'Sie sind im Urlaub.',
    'Ich esse heute eine Pizza.', 'Du trinkst jetzt einen Kaffee.', 'Wir nehmen morgen den Zug.', 'Sie kaufen jeden Tag Brot.',
    'Ich kann heute Abend das Abendessen machen.', 'Du musst morgen den Zug nehmen.', 'Wir wollen einen Film sehen.', 'Sie sucht ein Buch.',
    'Ich lese zu Hause ein Buch.', 'Du bringst ein Bier ins Café.', 'Wir essen in der Innenstadt eine Pizza.', 'Er bringt Brot zur Arbeit.',
    'Ich höre immer Musik.', 'Du guckst oft einen Film.', 'Wir machen manchmal ein Foto.', 'Sie nimmt normalerweise einen Kaffee.',
    'Ich bin glücklich, weil du eine Pizza hast.', 'Wir sind spät dran, aber ihr seid im Urlaub.', 'Er ist traurig, also machen wir das Abendessen.',
    'Wenn ich spät dran bin, nimmst du den Zug.', 'Du bevorzugst ein Eis.', 'Wir finden eine Fahrkarte.', 'Ich erwarte später einen Freund.',
    'Gestern habe ich das Mittagessen gekocht.', 'Gestern Abend haben wir das Abendessen bestellt.', 'Letzte Woche hast du die Rechnung bezahlt.',
    'Nächste Woche werde ich das Museum besuchen.', 'Nächstes Jahr werden wir in Deutschland Deutsch lernen.', 'Ich möchte einen Tisch.',
    'Du könntest ein Zimmer nehmen.', 'Sie sollte einen Tipp hören.', 'Früher benutzte ich immer den Weg.', 'Damals behieltest du den Namen.',
    'Ich esse eine Pizza, während du die Lektion liest.', 'Wir müssen das Problem verstehen.', 'Du erklärst die Lösung.', 'Sie lösen das Problem.',
    'Ihr besprecht das Projekt.', 'Ich entwickle eine Idee.', 'Endlich verstehe ich die Wahrheit.', 'Wir bewältigen eine Herausforderung.',
    'Du erreichst ein Ziel.', 'Sie verbessern die Situation.', 'Im Nachhinein habe ich die Gelegenheit genutzt.', 'Ich bin im siebten Himmel.',
    'Letztendlich hinterfragen wir den Schein.', 'Inzwischen unterschätzt ihr die Folgen.',
  ],
};
