// Français — the most-used words, from galaxy A1 out to C2.
//
//  - verbs carry présent, passé composé (with avoir), imparfait and futur;
//  - negation is one star, "ne…pas", which wraps the verb when spoken
//    (je ne mange pas, je n'ai pas mangé) and turns un / du / des into de;
//  - je, ne, que, si elide before a vowel (j'ai, n'ai, qu'il, s'il);
//  - feelings and describing words agree in gender and number;
//  - describing words are ones that follow the noun (une voiture neuve).

import { fr, P } from './conjugate.js';

const w = (t, c, en, x = {}) => ({ t, c, en, ...x });
const V = (t, c, en, conj, x = {}) => ({ t, c, en, ...conj, ...x });
const a = (t, en, plural = t) => ({ t, c: 'feeling', en, n: [t, plural] });
const f4 = (forms, en) => ({ t: forms.split('|')[0], c: 'feeling', en, g4: forms.split('|') });
const q4 = (forms, en) => ({ t: forms.split('|')[0], c: 'quality', en, g4: forms.split('|') });
const T = (t, en, tense) => ({ t, c: 'time', en, ...(tense ? { tense } : {}) });

// Polite conditionals: "voudrais" now, "aurais voulu" when the clause is in the past.
const COND = (forms, pp) => {
  const f = P(forms);
  const past = P('aurais|aurais|aurait|aurions|auriez|auraient').map((x) => `${x} ${pp}`);
  return { f, ft: { past, imp: past, fut: f } };
};

const ETRE = { f: P('suis|es|est|sommes|êtes|sont'), ft: { past: P('ai été|as été|a été|avons été|avez été|ont été'), imp: P('étais|étais|était|étions|étiez|étaient'), fut: P('serai|seras|sera|serons|serez|seront') } };
const AVOIR = fr('avoir', { pres: P('ai|as|a|avons|avez|ont'), nous: 'av', futStem: 'aur', pp: 'eu' });
const PRENDRE = (inf, pp) => { const b = inf.slice(0, -5); return fr(inf, { pres: P(`${b}ends|${b}ends|${b}end|${b}enons|${b}enez|${b}ennent`), nous: `${b}en`, pp }); };
const METTRE = (inf) => { const pre = inf.split(' ')[0].slice(0, -6); return fr(inf, { pres: P(['mets', 'mets', 'met', 'mettons', 'mettez', 'mettent'].map((x) => pre + x).join('|')), nous: `${pre}mett`, pp: `${pre}mis` }); };

export default {
  id: 'fr',
  name: 'Français',
  english: 'French',
  voice: 'fr-FR',
  invert: false,
  persons: ['je', 'tu', 'il / elle', 'nous', 'vous', 'ils / elles'],
  tenseNames: { pres: 'présent', past: 'passé composé', imp: 'imparfait', fut: 'futur' },
  hello: 'Bonjour ! Je veux un café.',
  levels: [
    // ------------------------------------------------------------ A1
    {
      cefr: 'A1', name: 'First Light', native: 'Première lumière', goal: 'Say what you want and what you have.',
      words: [
        w('je', 'who', 'I', { p: 0 }),
        V('vouloir', 'modal', 'want', fr('vouloir', { pres: P('veux|veux|veut|voulons|voulez|veulent'), nous: 'voul', futStem: 'voudr', pp: 'voulu' }), { also: ['action'] }),
        w('un café', 'thing', 'a coffee'),
        w('tu', 'who', 'you', { p: 1 }),
        V('avoir', 'action', 'have', AVOIR),
        w('une pizza', 'thing', 'a pizza'),
        w("de l'eau", 'thing', 'some water'),
        w('du pain', 'thing', 'some bread'),
        w('ne…pas', 'core', 'not', { neg: true }),
        w('une pomme', 'thing', 'an apple'), w('du lait', 'thing', 'some milk'), w('du vin', 'thing', 'some wine'),
        w('un thé', 'thing', 'a tea'), w('du fromage', 'thing', 'some cheese'),
      ],
      patterns: [
        { id: 'first-light', name: 'First Light', pattern: '[who] [action] [thing]', end: '.' },
        { id: 'refusal', name: 'The Refusal', pattern: '[who] ne…pas [action] [thing]', end: '.' },
      ],
    },
    {
      cefr: 'A1', name: 'Voices', native: 'Les voix', goal: 'Change the subject — watch the verb change with it.',
      words: [
        w('il', 'who', 'he', { p: 2 }),
        w('elle', 'who', 'she', { p: 2 }),
        w('nous', 'who', 'we', { p: 3 }),
        w('vous', 'who', 'you all', { p: 4 }),
        w('ils', 'who', 'they', { p: 5 }),
        w('elles', 'who', 'they (women)', { p: 5 }),
        w('un livre', 'thing', 'a book'),
        w('du temps', 'thing', 'some time'),
        w("de l'argent", 'thing', 'some money'),
        w('une voiture', 'thing', 'a car'), w('un téléphone', 'thing', 'a phone'), w('les clés', 'thing', 'the keys'),
        w('un travail', 'thing', 'a job'), w('une maison', 'thing', 'a house'),
      ],
      patterns: [{ id: 'curiosity', name: 'Curiosity', pattern: '[who] [action] [thing]', end: '?' }],
    },
    {
      cefr: 'A1', name: 'Moods', native: 'Les humeurs', goal: 'Say how people feel with “être”.',
      words: [
        V('être', 'core', 'be', ETRE),
        f4('heureux|heureuse|heureux|heureuses', 'happy'),
        a('triste', 'sad', 'tristes'),
        f4('gentil|gentille|gentils|gentilles', 'kind'),
        f4('fort|forte|forts|fortes', 'strong'),
        a('en retard', 'late'),
        a('en vacances', 'on holiday'),
        f4('intelligent|intelligente|intelligents|intelligentes', 'clever'), a('jeune', 'young', 'jeunes'),
        f4('élégant|élégante|élégants|élégantes', 'elegant'), f4('pressé|pressée|pressés|pressées', 'in a hurry'),
        f4('fatigué|fatiguée|fatigués|fatiguées', 'tired'), f4('content|contente|contents|contentes', 'glad'), f4('prêt|prête|prêts|prêtes', 'ready'),
      ],
      patterns: [
        { id: 'inner-weather', name: 'Inner Weather', pattern: '[who] être [feeling]', end: '.' },
        { id: 'clouded', name: 'Clouded', pattern: '[who] ne…pas être [feeling]', end: '.' },
      ],
    },
    {
      cefr: 'A1', name: 'Daily Orbit', native: 'Chaque jour', goal: 'Everyday actions, and when they happen.',
      words: [
        V('manger', 'action', 'eat', fr('manger')),
        V('boire', 'action', 'drink', fr('boire', { pres: P('bois|bois|boit|buvons|buvez|boivent'), nous: 'buv', futStem: 'boir', pp: 'bu' })),
        V('prendre', 'action', 'take / have', PRENDRE('prendre', 'pris')),
        V('acheter', 'action', 'buy', fr('acheter', { pres: P('achète|achètes|achète|achetons|achetez|achètent'), futStem: 'achèter' })),
        T('maintenant', 'now'), T("aujourd'hui", 'today'), T('demain', 'tomorrow'), T('ce soir', 'tonight'), T('tous les jours', 'every day'),
        V('écrire', 'action', 'write', fr('écrire', { pres: P('écris|écris|écrit|écrivons|écrivez|écrivent'), nous: 'écriv', futStem: 'écrir', pp: 'écrit' })),
        V('ouvrir', 'action', 'open', fr('ouvrir', { pres: P('ouvre|ouvres|ouvre|ouvrons|ouvrez|ouvrent'), nous: 'ouvr', pp: 'ouvert' })),
        V('fermer', 'action', 'close', fr('fermer')),
        V('nettoyer', 'action', 'clean', fr('nettoyer', { pres: P('nettoie|nettoies|nettoie|nettoyons|nettoyez|nettoient'), futStem: 'nettoier' })),
        w('une lettre', 'thing', 'a letter'),
        T('ce matin', 'this morning'), T('bientôt', 'soon'), T('à midi', 'at noon'),
        q4('neuf|neuve|neufs|neuves', 'new'), q4('chaud|chaude|chauds|chaudes', 'hot'), q4('froid|froide|froids|froides', 'cold'),
        q4('excellent|excellente|excellents|excellentes', 'good'), q4('cher|chère|chers|chères', 'expensive'),
      ],
      patterns: [
        { id: 'clockwork', name: 'Clockwork', pattern: '[who] [action] [thing] [time]', end: '.' },
        { id: 'detail', name: 'Fine Detail', pattern: '[who] [action] [thing] [quality]', end: '.' },
      ],
    },
    {
      cefr: 'A1', name: 'Possibility', native: 'Les possibilités', goal: 'Can, must, want + a verb in the infinitive.',
      words: [
        V('pouvoir', 'modal', 'can', fr('pouvoir', { pres: P('peux|peux|peut|pouvons|pouvez|peuvent'), nous: 'pouv', futStem: 'pourr', pp: 'pu' })),
        V('devoir', 'modal', 'must', fr('devoir', { pres: P('dois|dois|doit|devons|devez|doivent'), nous: 'dev', futStem: 'devr', pp: 'dû' })),
        V('faire', 'action', 'make / do', fr('faire', { pres: P('fais|fais|fait|faisons|faites|font'), nous: 'fais', futStem: 'fer', pp: 'fait' })),
        V('voir', 'action', 'see', fr('voir', { pres: P('vois|vois|voit|voyons|voyez|voient'), nous: 'voy', futStem: 'verr', pp: 'vu' })),
        V('chercher', 'action', 'look for', fr('chercher')),
        w('un film', 'thing', 'a film'), w('le train', 'thing', 'the train'), w('le dîner', 'thing', 'dinner'),
        V('appeler', 'action', 'call', fr('appeler', { pres: P('appelle|appelles|appelle|appelons|appelez|appellent'), futStem: 'appeller' })),
        V('rencontrer', 'action', 'meet', fr('rencontrer')),
        V('vendre', 'action', 'sell', fr('vendre')),
        w('un cadeau', 'thing', 'a present'), w('un parapluie', 'thing', 'an umbrella'),
      ],
      patterns: [{ id: 'possibility', name: 'Possibility', pattern: '[who] [modal] [action:inf] [thing] [time]', end: '.' }],
    },
    // ------------------------------------------------------------ A2
    {
      cefr: 'A2', name: 'Coordinates', native: 'Les lieux', goal: 'Say where things happen.',
      words: [
        w('à la maison', 'place', 'at home'), w('au travail', 'place', 'at work'), w('ici', 'place', 'here'), w('là-bas', 'place', 'there'),
        w('au centre-ville', 'place', 'downtown'), w('au café', 'place', 'at the café'),
        V('lire', 'action', 'read', fr('lire', { pres: P('lis|lis|lit|lisons|lisez|lisent'), nous: 'lis', futStem: 'lir', pp: 'lu' })),
        V('apporter', 'action', 'bring', fr('apporter')),
        w('une bière', 'thing', 'a beer'),
        w('en ville', 'place', 'in town'), w('au parc', 'place', 'in the park'), w('à la gare', 'place', 'at the station'),
        w('à la bibliothèque', 'place', 'at the library'), w('au supermarché', 'place', 'at the supermarket'),
        f4('occupé|occupée|occupés|occupées', 'busy'), a('calme', 'calm', 'calmes'), q4('énorme|énorme|énormes|énormes', 'big'),
      ],
      patterns: [{ id: 'coordinates', name: 'Coordinates', pattern: '[who] [modal] [action:inf] [thing] [place]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Habits', native: 'Les habitudes', goal: 'How often: always, often, sometimes.',
      words: [
        w('toujours', 'freq', 'always'), w('souvent', 'freq', 'often'), w('parfois', 'freq', 'sometimes'), w("d'habitude", 'freq', 'usually'),
        V('regarder', 'action', 'watch', fr('regarder')),
        V('écouter', 'action', 'listen to', fr('écouter')),
        w('la musique', 'thing', 'music'), w('une photo', 'thing', 'a photo'),
        w('de temps en temps', 'freq', 'now and then'), w('presque toujours', 'freq', 'almost always'),
        V('chanter', 'action', 'sing', fr('chanter')), V('jouer', 'action', 'play (music)', fr('jouer')),
        w('une chanson', 'thing', 'a song'),
      ],
      patterns: [{ id: 'habits', name: 'Orbit of Habits', pattern: '[who] [action] [freq] [thing] [place]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Bridges', native: 'Les ponts', goal: 'Join two ideas: and, but, because, so.',
      words: [
        w('et', 'link', 'and'), w('mais', 'link', 'but', { comma: true }), w('parce que', 'link', 'because'), w('donc', 'link', 'so', { comma: true }),
        w('quand', 'link', 'when'), w('si', 'link', 'if'), w('ou', 'link', 'or'),
        a('de bonne humeur', 'in a good mood'), a('en forme', 'fit'),
        w('ou bien', 'link', 'or else'), w('alors', 'link', 'so then', { comma: true }), w('après que', 'link', 'after'), w('tant que', 'link', 'as long as'),
      ],
      patterns: [{ id: 'binary', name: 'Binary Star', pattern: '[who] être [feeling] [link] [who] [action] [thing]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Wide Field', native: 'Le grand ciel', goal: 'Long sentences with every piece moving.',
      words: [
        V('savoir', 'modal', 'know how to', fr('savoir', { pres: P('sais|sais|sait|savons|savez|savent'), nous: 'sav', futStem: 'saur', pp: 'su' })),
        V('préférer', 'modal', 'prefer', fr('préférer', { pres: P('préfère|préfères|préfère|préférons|préférez|préfèrent') }), { also: ['action'] }),
        V('trouver', 'action', 'find', fr('trouver')),
        V('attendre', 'action', 'wait for', fr('attendre')),
        w('un ami', 'thing', 'a friend'), w('un billet', 'thing', 'a ticket'), w('une glace', 'thing', 'an ice cream'),
        T('plus tard', 'later'), T('le week-end', 'at the weekend'), w('à la mer', 'place', 'at the seaside'),
        V('perdre', 'action', 'lose', fr('perdre')),
        V('choisir', 'action', 'choose', fr('choisir')),
        V('offrir', 'action', 'give (as a gift)', fr('offrir', { pres: P('offre|offres|offre|offrons|offrez|offrent'), nous: 'offr', pp: 'offert' })),
        w('un sac', 'thing', 'a bag'), w('le billet de train', 'thing', 'the train ticket'),
        q4('ancien|ancienne|anciens|anciennes', 'old'), q4('magnifique|magnifique|magnifiques|magnifiques', 'beautiful'),
        q4('rouge|rouge|rouges|rouges', 'red'), q4('bon marché|bon marché|bon marché|bon marché', 'cheap'),
        f4('fâché|fâchée|fâchés|fâchées', 'angry'),
      ],
      patterns: [
        { id: 'wide-field', name: 'Wide Field', pattern: '[who] [modal] [action:inf] [thing] [place] [time]', end: '.' },
        { id: 'portrait', name: 'Portrait', pattern: '[who] [modal] [action:inf] [thing] [quality] [place]', end: '.' },
      ],
    },
    {
      cefr: 'A2', name: 'Yesterday', native: 'Hier', goal: 'Time words set the tense: swap “aujourd’hui” for “hier” and the verb moves into the past.',
      words: [
        T('hier', 'yesterday', 'past'), T('hier soir', 'last night', 'past'), T('la semaine dernière', 'last week', 'past'), T('il y a deux jours', 'two days ago', 'past'),
        V('cuisiner', 'action', 'cook', fr('cuisiner')),
        V('payer', 'action', 'pay', fr('payer', { pres: P('paie|paies|paie|payons|payez|paient'), futStem: 'paier' })),
        V('commander', 'action', 'order', fr('commander')),
        w("l'addition", 'thing', 'the bill'), w('le petit-déjeuner', 'thing', 'breakfast'), w('le déjeuner', 'thing', 'lunch'),
        T('avant-hier', 'the day before yesterday', 'past'), T('le mois dernier', 'last month', 'past'), T('il y a un instant', 'a moment ago', 'past'),
        w('les courses', 'thing', 'the shopping'), w('les devoirs', 'thing', 'the homework'),
      ],
      patterns: [{ id: 'yesterday', name: 'Echo of Yesterday', pattern: '[time] [who] [action] [thing]', end: '.' }],
    },
    {
      cefr: 'A2', name: 'Tomorrow', native: 'Demain', goal: 'The future tense — “la semaine prochaine” pulls every verb forward.',
      words: [
        T('la semaine prochaine', 'next week', 'fut'), T("l'année prochaine", 'next year', 'fut'), T('dans deux jours', 'in two days', 'fut'), T('un jour', 'one day', 'fut'),
        V('visiter', 'action', 'visit', fr('visiter')),
        V('apprendre', 'action', 'learn', PRENDRE('apprendre', 'appris')),
        w('le musée', 'thing', 'the museum'), w('le français', 'thing', 'French'),
        w('au restaurant', 'place', 'at the restaurant'), w('en France', 'place', 'in France'),
        T('le mois prochain', 'next month', 'fut'), T('après-demain', 'the day after tomorrow', 'fut'), T('sous peu', 'shortly', 'fut'),
        V('réserver', 'action', 'book', fr('réserver')),
        w('un voyage', 'thing', 'a trip'), w('à Paris', 'place', 'in Paris'), w("à l'étranger", 'place', 'abroad'),
      ],
      patterns: [{ id: 'tomorrow', name: 'Signal from Tomorrow', pattern: '[time] [who] [action] [thing] [place]', end: '.' }],
    },
    // ------------------------------------------------------------ B1
    {
      cefr: 'B1', name: 'Velvet Orbit', native: 'Avec douceur', goal: 'Polite conditionals: je voudrais, je pourrais, je devrais — and “j’aurais voulu” in the past.',
      words: [
        V('voudrais', 'modal', 'would like', COND('voudrais|voudrais|voudrait|voudrions|voudriez|voudraient', 'voulu'), { also: ['action'] }),
        V('pourrais', 'modal', 'could', COND('pourrais|pourrais|pourrait|pourrions|pourriez|pourraient', 'pu')),
        V('devrais', 'modal', 'should', COND('devrais|devrais|devrait|devrions|devriez|devraient', 'dû')),
        w('une table', 'thing', 'a table'), w('un conseil', 'thing', 'some advice'), w('une chambre', 'thing', 'a room'),
        a('disponible', 'available', 'disponibles'), a("d'accord", 'in agreement'),
        w('une information', 'thing', 'some information'), w('le menu', 'thing', 'the menu'), w('un rendez-vous', 'thing', 'an appointment'),
        a("à l'heure", 'on time'),
      ],
      patterns: [{ id: 'politeness', name: 'Velvet Orbit', pattern: '[who] [modal] [action:inf] [thing] [time]', end: '.' }],
    },
    {
      cefr: 'B1', name: 'Old Light', native: 'Les souvenirs', goal: 'The imparfait: how things used to be.',
      words: [
        T('avant', 'before / used to', 'imp'), T('à cette époque', 'in those days', 'imp'), T('dans ma jeunesse', 'when young', 'imp'),
        V('utiliser', 'action', 'use', fr('utiliser')),
        V('oublier', 'action', 'forget', fr('oublier')),
        V('retenir', 'action', 'remember', fr('retenir', { pres: P('retiens|retiens|retient|retenons|retenez|retiennent'), nous: 'reten', futStem: 'retiendr', pp: 'retenu' })),
        w('le nom', 'thing', 'the name'), w('le chemin', 'thing', 'the way'),
        f4('patient|patiente|patients|patientes', 'patient'),
        T('autrefois', 'once / back then', 'imp'), T("à l'époque", 'at that time', 'imp'),
        V('connaître', 'action', 'know (people, places)', fr('connaître', { pres: P('connais|connais|connaît|connaissons|connaissez|connaissent'), nous: 'connaiss', futStem: 'connaîtr', pp: 'connu' })),
        V('raconter', 'action', 'tell', fr('raconter')),
        w('la ville', 'thing', 'the city'), w('une histoire', 'thing', 'a story'),
        q4('italien|italienne|italiens|italiennes', 'Italian'), q4('important|importante|importants|importantes', 'important'),
        q4('difficile|difficile|difficiles|difficiles', 'difficult'),
        f4('surpris|surprise|surpris|surprises', 'surprised'), f4('nerveux|nerveuse|nerveux|nerveuses', 'nervous'),
      ],
      patterns: [{ id: 'memories', name: 'Old Light', pattern: '[time] [who] [action] [freq] [thing]', end: '.' }],
    },
    {
      cefr: 'B1', name: 'Chain of Worlds', native: 'Les liens', goal: 'Longer links: while, then, even though, however.',
      words: [
        w('pendant que', 'link', 'while'), w('puis', 'link', 'then', { comma: true }), w('même si', 'link', 'even though'),
        w('cependant', 'link', 'however', { comma: true }), w('en plus', 'link', 'moreover', { comma: true }),
        a('de mauvaise humeur', 'in a bad mood'), w('la leçon', 'thing', 'the lesson'), w('au bureau', 'place', 'at the office'),
        w('par contre', 'link', 'instead', { comma: true }), w('en fait', 'link', 'in fact', { comma: true }), w('ainsi', 'link', 'so', { comma: true }),
        w('à la salle de sport', 'place', 'at the gym'), f4('grincheux|grincheuse|grincheux|grincheuses', 'grumpy'),
      ],
      patterns: [
        { id: 'chain', name: 'Chain of Worlds', pattern: '[who] [action] [thing] [time] [link] [who] être [feeling]', end: '.' },
        { id: 'mirror', name: 'Mirror Pair', pattern: '[who] être [feeling] [link] [who] [action] [thing] [quality]', end: '.' },
      ],
    },
    // ------------------------------------------------------------ B2
    {
      cefr: 'B2', name: 'Thought Nebula', native: 'Les idées', goal: 'Talk about ideas, problems and decisions.',
      words: [
        V('comprendre', 'action', 'understand', PRENDRE('comprendre', 'compris')),
        V('expliquer', 'action', 'explain', fr('expliquer')),
        V('résoudre', 'action', 'solve', fr('résoudre', { pres: P('résous|résous|résout|résolvons|résolvez|résolvent'), nous: 'résolv', futStem: 'résoudr', pp: 'résolu' })),
        V('discuter', 'action', 'discuss', fr('discuter')),
        V('développer', 'action', 'develop', fr('développer')),
        w('une idée', 'thing', 'an idea'), w('le projet', 'thing', 'the project'), w('le problème', 'thing', 'the problem'),
        w('la solution', 'thing', 'the solution'), w('une décision', 'thing', 'a decision'),
        V('proposer', 'action', 'propose', fr('proposer')), V('organiser', 'action', 'organise', fr('organiser')),
        w('un plan', 'thing', 'a plan'), w('une réunion', 'thing', 'a meeting'), w('le résultat', 'thing', 'the result'),
      ],
      patterns: [{ id: 'ideas', name: 'Thought Nebula', pattern: '[who] [modal] [action:inf] [thing] [link] [who] [action] [thing]', end: '.' }],
    },
    {
      cefr: 'B2', name: 'Fine Structure', native: 'Les nuances', goal: 'Nuance: finally, really, rarely, again.',
      words: [
        w('enfin', 'freq', 'finally'), w('vraiment', 'freq', 'really'), w('rarement', 'freq', 'rarely'), w('de nouveau', 'freq', 'again'),
        w("l'avenir", 'thing', 'the future'), w('la vérité', 'thing', 'the truth'), w('le monde', 'thing', 'the world'),
        f4('inquiet|inquiète|inquiets|inquiètes', 'worried'), a('responsable', 'responsible', 'responsables'),
        w('tout de suite', 'freq', 'straight away'), w('encore', 'freq', 'still'),
        w('la liberté', 'thing', 'freedom'), w('la nature', 'thing', 'nature'), a('optimiste', 'optimistic', 'optimistes'),
      ],
      patterns: [{ id: 'nuance', name: 'Fine Structure', pattern: '[time] [who] [action] [freq] [thing] [place]', end: '.' }],
    },
    // ------------------------------------------------------------ C1
    {
      cefr: 'C1', name: 'Deep Field', native: 'Le champ profond', goal: 'Challenges, goals and results.',
      words: [
        V('affronter', 'action', 'face', fr('affronter')),
        V('atteindre', 'action', 'reach', fr('atteindre', { pres: P('atteins|atteins|atteint|atteignons|atteignez|atteignent'), nous: 'atteign', futStem: 'atteindr', pp: 'atteint' })),
        V('obtenir', 'action', 'obtain', fr('obtenir', { pres: P('obtiens|obtiens|obtient|obtenons|obtenez|obtiennent'), nous: 'obten', futStem: 'obtiendr', pp: 'obtenu' })),
        V('améliorer', 'action', 'improve', fr('améliorer')),
        V('partager', 'action', 'share', fr('partager')),
        w('un défi', 'thing', 'a challenge'), w('un objectif', 'thing', 'a goal'), w("l'expérience", 'thing', 'the experience'),
        w('le succès', 'thing', 'success'), w('la situation', 'thing', 'the situation'),
        f4('épuisé|épuisée|épuisés|épuisées', 'worn out'),
        V('surmonter', 'action', 'overcome', fr('surmonter')), V('gérer', 'action', 'manage', fr('gérer', { pres: P('gère|gères|gère|gérons|gérez|gèrent') })),
        V('construire', 'action', 'build', fr('construire', { pres: P('construis|construis|construit|construisons|construisez|construisent'), nous: 'construis', futStem: 'construir', pp: 'construit' })),
        w('une carrière', 'thing', 'a career'), w('le risque', 'thing', 'the risk'),
      ],
      patterns: [{ id: 'deep-field', name: 'Deep Field', pattern: '[time] [who] [modal] [action:inf] [thing] [link] [who] [action] [thing]', end: '.' }],
    },
    {
      cefr: 'C1', name: 'Gravity of Reason', native: 'L’argumentation', goal: 'Argue: however, therefore, and yet, since.',
      words: [
        w('toutefois', 'link', 'however', { comma: true }), w('par conséquent', 'link', 'therefore', { comma: true }),
        w('et pourtant', 'link', 'and yet', { comma: true }), w('puisque', 'link', 'since'), w('étant donné que', 'link', 'given that'),
        w('au contraire', 'link', 'on the contrary', { comma: true }),
        f4('ponctuel|ponctuelle|ponctuels|ponctuelles', 'punctual'),
        w('néanmoins', 'link', 'nonetheless', { comma: true }), w('du coup', 'link', 'consequently', { comma: true }), w('vu que', 'link', 'seeing that'),
        a('en sécurité', 'safe'),
      ],
      patterns: [{ id: 'reason', name: 'Gravity of Reason', pattern: '[who] être [feeling] [time] [link] [who] ne…pas [action] [thing]', end: '.' }],
    },
    // ------------------------------------------------------------ C2
    {
      cefr: 'C2', name: 'Strange Attractor', native: 'Les expressions', goal: 'Idioms that sound native.',
      words: [
        T('avec le recul', 'in hindsight', 'past'), T('à la longue', 'in the long run', 'fut'),
        a('aux anges', 'over the moon'),
        V('saisir', 'action', 'seize', fr('saisir')),
        V('négliger', 'action', 'neglect', fr('négliger')),
        w("l'occasion", 'thing', 'the opportunity'), w('les détails', 'thing', 'the details'),
        V('taquiner', 'action', 'tease', fr('taquiner')),
        f4('déprimé|déprimée|déprimés|déprimées', 'down in the dumps'), T('du jour au lendemain', 'out of the blue'),
        w('le fil', 'thing', 'the thread (of a talk)'),
      ],
      patterns: [{ id: 'idioms', name: 'Strange Attractor', pattern: '[time] [who] [action] [thing] [link] [who] être [feeling]', end: '.' }],
    },
    {
      cefr: 'C2', name: 'Far Horizon', native: 'L’horizon lointain', goal: 'Everything moving at once — the far edge of the language.',
      words: [
        V('remettre en question', 'action', 'call into question', METTRE('remettre en question')),
        V('sous-estimer', 'action', 'underestimate', fr('sous-estimer')),
        w('un compromis', 'thing', 'a compromise'), w('la complexité', 'thing', 'the complexity'),
        w('les conséquences', 'thing', 'the consequences'), w('les apparences', 'thing', 'appearances'),
        T('en fin de compte', 'in the end'), T('entre-temps', 'in the meantime'),
        V('assumer', 'action', 'come to terms with', fr('assumer')),
        w('un dilemme', 'thing', 'a dilemma'), w('les nuances', 'thing', 'the nuances'), w('le point de vue', 'thing', 'the point of view'),
      ],
      patterns: [{ id: 'far-horizon', name: 'Far Horizon', pattern: '[time] [who] [modal] [action:inf] [thing] [place] [link] [who] [action] [freq] [thing]', end: '.' }],
    },
  ],
  semantics: {
    kinds: {},
    objects: {},
    modalActs: { savoir: 'faire cuisiner lire utiliser résoudre expliquer développer améliorer apprendre' },
  },
  // Singular and plural of each countable noun, without the article.
  nouns: {
    'un café': ['café', 'cafés'], 'une pizza': ['pizza', 'pizzas'], 'une pomme': ['pomme', 'pommes'], 'un thé': ['thé', 'thés'],
    'un livre': ['livre', 'livres'], 'une voiture': ['voiture', 'voitures'], 'un téléphone': ['téléphone', 'téléphones'], 'les clés': ['clé', 'clés'],
    'un travail': ['travail', 'travaux'], 'une maison': ['maison', 'maisons'], 'une lettre': ['lettre', 'lettres'], 'un film': ['film', 'films'],
    'le train': ['train', 'trains'], 'un cadeau': ['cadeau', 'cadeaux'], 'un parapluie': ['parapluie', 'parapluies'], 'une bière': ['bière', 'bières'],
    'une photo': ['photo', 'photos'], 'une chanson': ['chanson', 'chansons'], 'un ami': ['ami', 'amis'], 'un billet': ['billet', 'billets'],
    'une glace': ['glace', 'glaces'], 'un sac': ['sac', 'sacs'], 'le billet de train': ['billet de train', 'billets de train'],
    "l'addition": ['addition', 'additions'], 'le musée': ['musée', 'musées'], 'un voyage': ['voyage', 'voyages'], 'une table': ['table', 'tables'],
    'un conseil': ['conseil', 'conseils'], 'une chambre': ['chambre', 'chambres'], 'une information': ['information', 'informations'],
    'le menu': ['menu', 'menus'], 'un rendez-vous': ['rendez-vous', 'rendez-vous'], 'le nom': ['nom', 'noms'], 'le chemin': ['chemin', 'chemins'],
    'la ville': ['ville', 'villes'], 'une histoire': ['histoire', 'histoires'], 'la leçon': ['leçon', 'leçons'], 'une idée': ['idée', 'idées'],
    'le projet': ['projet', 'projets'], 'le problème': ['problème', 'problèmes'], 'la solution': ['solution', 'solutions'],
    'une décision': ['décision', 'décisions'], 'un plan': ['plan', 'plans'], 'une réunion': ['réunion', 'réunions'], 'le résultat': ['résultat', 'résultats'],
    'un défi': ['défi', 'défis'], 'un objectif': ['objectif', 'objectifs'], "l'expérience": ['expérience', 'expériences'],
    'la situation': ['situation', 'situations'], 'une carrière': ['carrière', 'carrières'], 'le risque': ['risque', 'risques'],
    "l'occasion": ['occasion', 'occasions'], 'les détails': ['détail', 'détails'], 'un compromis': ['compromis', 'compromis'],
    'les conséquences': ['conséquence', 'conséquences'], 'un dilemme': ['dilemme', 'dilemmes'], 'les nuances': ['nuance', 'nuances'],
    'le point de vue': ['point de vue', 'points de vue'],
  },
  // nouns whose article doesn't show the gender
  genders: {
    "de l'eau": 'f', "de l'argent": 'm', "l'addition": 'f', "l'avenir": 'm', "l'expérience": 'f', "l'occasion": 'f',
    'les clés': 'f', 'les courses': 'f', 'les devoirs': 'm', 'les détails': 'm', 'les conséquences': 'f', 'les apparences': 'f', 'les nuances': 'f',
  },
  examples: [
    'Je veux un café.', 'Tu as du pain.', "Je n'ai pas de temps.", 'Nous voulons une pizza.', 'Il a un livre.',
    "Elle veut de l'eau.", "Vous avez de l'argent ?", "Ils n'ont pas de temps.", 'Je suis heureux.', 'Nous sommes en retard.',
    'Tu es gentil.', 'Ils sont en vacances.', 'Elle est forte.', 'Vous êtes tristes.', "Je mange une pizza aujourd'hui.",
    'Tu bois un café maintenant.', 'Nous prenons le train demain.', 'Ils achètent du pain tous les jours.', "Il boit de l'eau ce soir.",
    'Je peux faire le dîner ce soir.', 'Tu dois prendre le train demain.', 'Nous voulons voir un film.', 'Elle cherche un livre.',
    'Je lis un livre à la maison.', 'Tu apportes une bière au café.', 'Nous mangeons une pizza au centre-ville.', 'Je dois faire le dîner à la maison.',
    'Ils boivent un café ici.', 'Vous lisez un livre là-bas.', 'Il apporte du pain au travail.', "J'écoute toujours la musique.",
    'Tu regardes souvent un film à la maison.', 'Nous faisons parfois une photo.', "Elle prend d'habitude un café au café.",
    'Je suis heureux parce que tu as une pizza.', 'Nous sommes en retard, mais vous êtes en vacances.', 'Je suis de bonne humeur et tu es en forme.',
    'Il est triste, donc nous faisons le dîner.', 'Quand je suis en retard tu prends le train.', 'Si tu veux un café je peux faire un café.',
    'Je sais faire le dîner.', 'Tu préfères une glace.', 'Nous trouvons un billet.', "J'attends un ami plus tard.",
    'Vous achetez un billet le week-end.', 'Nous voulons manger une glace à la mer.', "Hier j'ai cuisiné le déjeuner.",
    'Hier soir nous avons commandé le dîner.', "La semaine dernière tu as payé l'addition.", 'La semaine prochaine je visiterai le musée.',
    "L'année prochaine nous apprendrons le français en France.", 'Je voudrais une table.', 'Tu pourrais prendre une chambre.',
    'Elle devrait écouter un conseil.', "Avant j'utilisais toujours le chemin.", 'À cette époque tu retenais le nom.',
    'Je mange une pizza pendant que tu lis la leçon.', 'Nous devons comprendre le problème.', 'Tu expliques la solution.',
    'Ils résolvent le problème.', 'Vous discutez le projet.', 'Je développe une idée.', 'Enfin je comprends la vérité.',
    'Nous affrontons un défi.', 'Tu atteins un objectif.', "Elle obtient l'expérience.", 'Ils améliorent la situation.',
    "Avec le recul j'ai saisi l'occasion.", 'À la longue tu négligeras les détails.', 'Je suis aux anges.',
    'En fin de compte nous remettons en question les apparences.', 'Entre-temps vous sous-estimez les conséquences.',
  ],
};
