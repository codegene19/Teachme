// Sentence sense: which kind of thing each noun is, and exactly which kinds
// each verb takes, so generated sentences say things people say ("cucino la
// cena", never "cucino il gelato"; "pago il conto", never "compro il conto").
// Applied on top of the packs' own semantics (index.js): `kinds` re-files
// nouns, `objects` replaces a verb's list. Every pairing was reviewed against
// a sample of generated sentences.
//
// Kinds:
//   drink · dish (meals you cook or wait for) · food (things you just eat)
//   book · letter · menu · tale (a story) · lesson · lang
//   watch (film, photo) · listen (music) · song
//   time · money · item (phone) · keys · gift · container (bag, umbrella)
//   vehicle (car) · service (train) · cab (taxi)
//   house · room · furniture (table) · place (museum, city, neighbourhood)
//   ticket · bill · event (appointment) · meeting · trip · errand
//   person · advice (advice, information) · name · way · thread (of a talk)
//   idea (idea, project, solution, plan) · view (point of view) · decision · deal (compromise)
//   goal (result, goal, experience, success) · job (job, career) · chance
//   issue (problem, challenge, dilemma) · risk (risk, complexity, consequences) · situation
//   truth (truth, future, world) · value (freedom, nature, appearances) · nuance (details, nuances)

const IT_KINDS = {
  'un caffè': 'drink', "l'acqua": 'drink', 'il latte': 'drink', 'il vino': 'drink', 'un tè': 'drink', 'una birra': 'drink',
  'una pizza': 'dish', 'la cena': 'dish', 'il pranzo': 'dish', 'la colazione': 'dish',
  'il pane': 'food', 'una mela': 'food', 'il formaggio': 'food', 'il gelato': 'food',
  'un libro': 'book', 'una lettera': 'letter', 'il menù': 'menu', 'una storia': 'tale',
  'tempo': 'time', 'i soldi': 'money',
  'una macchina': 'vehicle', 'il treno': 'service',
  'un telefono': 'item', 'le chiavi': 'keys', 'un regalo': 'gift', 'una borsa': 'container', 'un ombrello': 'container',
  'un lavoro': 'job', 'una carriera': 'job',
  'il risultato': 'goal', 'un obiettivo': 'goal', "l'esperienza": 'goal', 'il successo': 'goal', 'un compromesso': 'deal',
  'una casa': 'house', 'una camera': 'room', 'un tavolo': 'furniture',
  'un film': 'watch', 'una foto': 'watch', 'la musica': 'listen', 'una canzone': 'song',
  'un amico': 'person',
  'un biglietto': 'ticket', 'il biglietto del treno': 'ticket', 'il conto': 'bill', 'un appuntamento': 'event', 'una riunione': 'meeting',
  'la spesa': 'errand', 'i compiti': 'errand', 'il museo': 'place', 'la città': 'place', "l'italiano": 'lang', 'un viaggio': 'trip',
  'un consiglio': 'advice', "un'informazione": 'advice', 'il nome': 'name', 'la strada': 'way', 'il filo del discorso': 'thread',
  'la lezione': 'lesson',
  "un'idea": 'idea', 'il progetto': 'idea', 'la soluzione': 'idea', 'un piano': 'idea', 'il punto di vista': 'view', 'una decisione': 'decision',
  'il problema': 'issue', 'una sfida': 'issue', 'un dilemma': 'issue',
  'il rischio': 'risk', 'la complessità': 'risk', 'le conseguenze': 'risk', 'la situazione': 'situation',
  'il futuro': 'truth', 'la verità': 'truth', 'il mondo': 'truth',
  'la libertà': 'value', 'la natura': 'value', 'le apparenze': 'value',
  'i dettagli': 'nuance', 'le sfumature': 'nuance', "l'occasione": 'chance',
};

const ES_KINDS = {
  'un café': 'drink', agua: 'drink', leche: 'drink', vino: 'drink', 'un té': 'drink', 'una cerveza': 'drink',
  'una pizza': 'dish', 'la cena': 'dish', 'el almuerzo': 'dish', 'el desayuno': 'dish',
  pan: 'food', 'una manzana': 'food', queso: 'food', 'un helado': 'food',
  'un libro': 'book', 'una carta': 'letter', 'el menú': 'menu', 'una historia': 'tale',
  tiempo: 'time', dinero: 'money',
  'un coche': 'vehicle', 'el tren': 'service', 'un taxi': 'cab',
  'un teléfono': 'item', 'las llaves': 'keys', 'un regalo': 'gift', 'una bolsa': 'container', 'un paraguas': 'container',
  'un trabajo': 'job', 'una carrera': 'job',
  'el resultado': 'goal', 'un objetivo': 'goal', 'la experiencia': 'goal', 'el éxito': 'goal', 'un compromiso': 'deal',
  'una casa': 'house', 'una habitación': 'room', 'una mesa': 'furniture',
  'una película': 'watch', 'una foto': 'watch', 'música': 'listen', 'una canción': 'song',
  'el billete de tren': 'ticket', 'la cuenta': 'bill', 'una cita': 'event', 'una reunión': 'meeting',
  'la compra': 'errand', 'los deberes': 'errand', 'el museo': 'place', 'el barrio': 'place', 'el español': 'lang', 'un viaje': 'trip',
  'un consejo': 'advice', 'una información': 'advice', 'el nombre': 'name', 'el camino': 'way', 'el hilo': 'thread',
  'la lección': 'lesson',
  'una idea': 'idea', 'el proyecto': 'idea', 'la solución': 'idea', 'un plan': 'idea', 'el punto de vista': 'view', 'una decisión': 'decision',
  'el problema': 'issue', 'un reto': 'issue', 'un dilema': 'issue',
  'el riesgo': 'risk', 'la complejidad': 'risk', 'las consecuencias': 'risk', 'la situación': 'situation',
  'el futuro': 'truth', 'la verdad': 'truth', 'el mundo': 'truth',
  'la libertad': 'value', 'la naturaleza': 'value', 'las apariencias': 'value',
  'los detalles': 'nuance', 'los matices': 'nuance', 'la oportunidad': 'chance',
};

// Shared lists, so Italian and Spanish verbs with the same meaning take the same things.
const WANT = 'food dish drink book letter menu tale watch ticket bill room house furniture advice time money idea goal job item gift container vehicle';
const HAVE = 'food dish drink book letter menu watch person time money ticket bill room house furniture idea issue goal job item keys gift container vehicle event meeting advice';
const TAKE = 'food dish drink service vehicle room furniture ticket decision book keys';
const BUY = 'food dish drink book watch ticket item gift container vehicle furniture house';
const WRITE = 'book letter menu tale name';
const OPEN = 'container book letter menu gift room';
const CLOSE = 'container book letter menu room';
const CLEAN = 'room house furniture item container vehicle';
const MAKE = 'watch errand trip meeting';
const SEE = 'watch person place truth nuance';
const LOOK_FOR = 'food drink book person money ticket room house furniture advice name way idea time item keys gift container goal job vehicle deal';
const SELL = 'food drink item container vehicle book furniture house';
const READ = 'book letter menu tale lesson';
const BRING = 'food dish drink book letter person ticket bill item keys gift container';
const PREFER = 'food dish drink book watch listen song ticket room house furniture item gift container vehicle';
const FIND = 'person money ticket room house furniture advice name way time idea goal job item keys gift container vehicle deal';
const LOSE = 'item keys container ticket service vehicle time money job way thread';
const CHOOSE = 'food dish drink item gift container room house furniture ticket idea';
const GIVE = 'item container book watch';
const PAY = 'bill ticket food dish drink';
const BOOK = 'room furniture ticket trip service event';
const USE = 'money time lang room item keys container vehicle advice';
const FORGET = 'name way person ticket idea item keys gift container event meeting';
const REMEMBER = 'name way thread person ticket idea event meeting advice';
const UNDERSTAND = 'issue risk situation idea view lesson truth lang nuance value advice';
const EXPLAIN = 'issue risk situation idea view lesson truth nuance way';
const DISCUSS = 'issue risk situation idea view decision';
const ORGANISE = 'trip idea errand event meeting';
const FACE = 'issue risk situation truth';
const OBTAIN = 'goal job money ticket room';
const IMPROVE = 'situation idea lang goal job';
const SHARE = 'idea view food dish drink goal watch listen song advice';
const MANAGE = 'issue risk situation idea trip meeting';
const QUESTION = 'truth idea view decision value nuance';
const NEGLECT = 'nuance issue risk';
const without = (list, ...kinds) => list.split(' ').filter((k) => !kinds.includes(k)).join(' ');

const FR_KINDS = {
  'un café': 'drink', "de l'eau": 'drink', 'du lait': 'drink', 'du vin': 'drink', 'un thé': 'drink', 'une bière': 'drink',
  'une pizza': 'dish', 'le dîner': 'dish', 'le déjeuner': 'dish', 'le petit-déjeuner': 'dish',
  'du pain': 'food', 'une pomme': 'food', 'du fromage': 'food', 'une glace': 'food',
  'un livre': 'book', 'une lettre': 'letter', 'le menu': 'menu', 'une histoire': 'tale',
  'du temps': 'time', "de l'argent": 'money', 'une voiture': 'vehicle', 'le train': 'service',
  'un téléphone': 'item', 'les clés': 'keys', 'un cadeau': 'gift', 'un sac': 'container', 'un parapluie': 'container',
  'un travail': 'job', 'une carrière': 'job', 'le résultat': 'goal', 'un objectif': 'goal', "l'expérience": 'goal', 'le succès': 'goal',
  'un compromis': 'deal', 'une maison': 'house', 'une chambre': 'room', 'une table': 'furniture',
  'un film': 'watch', 'une photo': 'watch', 'la musique': 'listen', 'une chanson': 'song', 'un ami': 'person',
  'un billet': 'ticket', 'le billet de train': 'ticket', "l'addition": 'bill', 'un rendez-vous': 'event', 'une réunion': 'meeting',
  'les courses': 'errand', 'les devoirs': 'errand', 'le musée': 'place', 'la ville': 'place', 'le français': 'lang', 'un voyage': 'trip',
  'un conseil': 'advice', 'une information': 'advice', 'le nom': 'name', 'le chemin': 'way', 'le fil': 'thread', 'la leçon': 'lesson',
  'une idée': 'idea', 'le projet': 'idea', 'la solution': 'idea', 'un plan': 'idea', 'le point de vue': 'view', 'une décision': 'decision',
  'le problème': 'issue', 'un défi': 'issue', 'un dilemme': 'issue', 'le risque': 'risk', 'la complexité': 'risk', 'les conséquences': 'risk',
  'la situation': 'situation', "l'avenir": 'truth', 'la vérité': 'truth', 'le monde': 'truth',
  'la liberté': 'value', 'la nature': 'value', 'les apparences': 'value', 'les détails': 'nuance', 'les nuances': 'nuance', "l'occasion": 'chance',
};

const DE_KINDS = {
  'einen Kaffee': 'drink', Wasser: 'drink', Milch: 'drink', Wein: 'drink', 'einen Tee': 'drink', 'ein Bier': 'drink',
  'eine Pizza': 'dish', 'das Abendessen': 'dish', 'das Mittagessen': 'dish', 'das Frühstück': 'dish',
  Brot: 'food', 'einen Apfel': 'food', Käse: 'food', 'ein Eis': 'food',
  'ein Buch': 'book', 'einen Brief': 'letter', 'die Speisekarte': 'menu', 'eine Geschichte': 'tale',
  Zeit: 'time', Geld: 'money', 'ein Auto': 'vehicle', 'den Zug': 'service',
  'ein Handy': 'item', 'die Schlüssel': 'keys', 'ein Geschenk': 'gift', 'eine Tasche': 'container', 'einen Regenschirm': 'container',
  'einen Job': 'job', 'eine Karriere': 'job', 'das Ergebnis': 'goal', 'ein Ziel': 'goal', 'die Erfahrung': 'goal', 'den Erfolg': 'goal',
  'einen Kompromiss': 'deal', 'ein Haus': 'house', 'ein Zimmer': 'room', 'einen Tisch': 'furniture',
  'einen Film': 'watch', 'ein Foto': 'watch', Musik: 'listen', 'ein Lied': 'song', 'einen Freund': 'person',
  'eine Fahrkarte': 'ticket', 'die Zugfahrkarte': 'ticket', 'die Rechnung': 'bill', 'einen Termin': 'event', 'eine Besprechung': 'meeting',
  'den Einkauf': 'errand', 'die Hausaufgaben': 'errand', 'das Museum': 'place', 'die Stadt': 'place', Deutsch: 'lang', 'eine Reise': 'trip',
  'einen Tipp': 'advice', 'eine Information': 'advice', 'den Namen': 'name', 'den Weg': 'way', 'den Faden': 'thread', 'die Lektion': 'lesson',
  'eine Idee': 'idea', 'das Projekt': 'idea', 'die Lösung': 'idea', 'einen Plan': 'idea', 'den Standpunkt': 'view', 'eine Entscheidung': 'decision',
  'das Problem': 'issue', 'eine Herausforderung': 'issue', 'ein Dilemma': 'issue', 'das Risiko': 'risk', 'die Komplexität': 'risk', 'die Folgen': 'risk',
  'die Situation': 'situation', 'die Zukunft': 'truth', 'die Wahrheit': 'truth', 'die Welt': 'truth',
  'die Freiheit': 'value', 'die Natur': 'value', 'den Schein': 'value', 'die Details': 'nuance', 'die Nuancen': 'nuance', 'die Gelegenheit': 'chance',
};

export const SENSE = {
  it: {
    kinds: IT_KINDS,
    objects: {
      volere: WANT, vorrei: WANT, avere: HAVE, mangiare: 'food dish', bere: 'drink', prendere: TAKE, comprare: BUY,
      scrivere: WRITE, aprire: OPEN, chiudere: CLOSE, pulire: CLEAN, fare: MAKE, vedere: SEE, cercare: LOOK_FOR,
      chiamare: 'person', incontrare: 'person', vendere: SELL, leggere: READ, portare: BRING, guardare: 'watch person place',
      ascoltare: 'listen song lesson advice person tale', cantare: 'song', suonare: 'listen song', preferire: PREFER, trovare: FIND,
      aspettare: 'person service dish letter', perdere: LOSE, scegliere: CHOOSE, regalare: GIVE, cucinare: 'dish', pagare: PAY,
      ordinare: 'food dish drink', visitare: 'place person', imparare: 'lang lesson name way', prenotare: BOOK, usare: USE,
      dimenticare: FORGET, ricordare: REMEMBER, conoscere: 'person place lang way', raccontare: 'tale idea',
      capire: UNDERSTAND, spiegare: EXPLAIN, risolvere: 'issue situation', discutere: DISCUSS, sviluppare: 'idea view',
      proporre: 'idea decision deal', organizzare: ORGANISE, affrontare: FACE, raggiungere: 'goal deal', ottenere: OBTAIN,
      migliorare: IMPROVE, condividere: SHARE, superare: 'issue situation', gestire: MANAGE, costruire: 'idea job',
      cogliere: 'chance', trascurare: `${NEGLECT} person`, 'prendere in giro': 'person', 'mettere in discussione': QUESTION,
      sottovalutare: 'issue risk situation', 'fare i conti con': FACE,
    },
  },
  es: {
    kinds: ES_KINDS,
    objects: {
      // Spanish needs "a" before a person as an object, so people stay out of these lists
      querer: WANT, 'querría': WANT, necesitar: WANT, tener: without(HAVE, 'person'),
      comer: 'food dish', beber: 'drink', tomar: `${TAKE} cab`, comprar: BUY, escribir: WRITE, abrir: OPEN, cerrar: CLOSE,
      limpiar: CLEAN, hacer: MAKE, ver: without(SEE, 'person'), buscar: `${without(LOOK_FOR, 'person')} service cab`,
      llamar: 'cab', conocer: 'place lang way', vender: SELL, leer: READ, llevar: without(BRING, 'person'),
      escuchar: 'listen song lesson advice tale', cantar: 'song', tocar: 'listen song', preferir: PREFER,
      encontrar: `${without(FIND, 'person')} service cab`, esperar: 'service cab dish letter', perder: `${LOSE} cab`,
      elegir: CHOOSE, regalar: GIVE, cocinar: 'dish', pagar: PAY, pedir: 'food dish drink bill advice cab', visitar: 'place',
      aprender: 'lang lesson name way', reservar: `${BOOK} cab`, usar: USE, olvidar: without(FORGET, 'person'),
      recordar: without(REMEMBER, 'person'), contar: 'tale idea', entender: UNDERSTAND, explicar: EXPLAIN,
      resolver: 'issue situation', discutir: DISCUSS, desarrollar: 'idea view', proponer: 'idea decision deal', organizar: ORGANISE,
      afrontar: FACE, alcanzar: 'goal deal', obtener: OBTAIN, mejorar: IMPROVE, compartir: SHARE, superar: 'issue situation',
      gestionar: MANAGE, construir: 'idea job', aprovechar: 'chance', descuidar: NEGLECT, 'echar de menos': 'place food dish',
      'poner en duda': QUESTION, subestimar: 'issue risk situation', 'hacer frente a': FACE,
    },
  },
  fr: {
    kinds: FR_KINDS,
    objects: {
      vouloir: WANT, voudrais: WANT, avoir: HAVE, manger: 'food dish', boire: 'drink', prendre: TAKE, acheter: BUY,
      écrire: WRITE, ouvrir: OPEN, fermer: CLOSE, nettoyer: CLEAN, faire: MAKE, voir: SEE, chercher: LOOK_FOR,
      appeler: 'person', rencontrer: 'person', vendre: SELL, lire: READ, apporter: BRING, regarder: 'watch person place',
      écouter: 'listen song lesson advice person tale', chanter: 'song', jouer: 'listen song', préférer: PREFER, trouver: FIND,
      attendre: 'person service dish letter', perdre: LOSE, choisir: CHOOSE, offrir: GIVE, cuisiner: 'dish', payer: PAY,
      commander: 'food dish drink', visiter: 'place', apprendre: 'lang lesson name way', réserver: BOOK, utiliser: USE,
      oublier: FORGET, retenir: REMEMBER, connaître: 'person place lang way', raconter: 'tale idea',
      comprendre: UNDERSTAND, expliquer: EXPLAIN, résoudre: 'issue situation', discuter: DISCUSS, développer: 'idea view',
      proposer: 'idea decision deal', organiser: ORGANISE, affronter: FACE, atteindre: 'goal deal', obtenir: OBTAIN,
      améliorer: IMPROVE, partager: SHARE, surmonter: 'issue situation', gérer: MANAGE, construire: 'idea job',
      saisir: 'chance', négliger: `${NEGLECT} person`, taquiner: 'person', 'remettre en question': QUESTION,
      'sous-estimer': 'issue risk situation', assumer: FACE,
    },
  },
  de: {
    kinds: DE_KINDS,
    objects: {
      wollen: WANT, möchten: WANT, haben: HAVE, essen: 'food dish', trinken: 'drink', nehmen: TAKE, kaufen: BUY,
      schreiben: WRITE, öffnen: OPEN, schließen: CLOSE, putzen: CLEAN, machen: MAKE, sehen: SEE, suchen: LOOK_FOR,
      rufen: 'person', treffen: 'person', verkaufen: SELL, lesen: READ, bringen: BRING, gucken: 'watch',
      hören: 'listen song lesson advice tale', singen: 'song', spielen: 'listen song', bevorzugen: PREFER, finden: FIND,
      erwarten: 'person service letter', verlieren: LOSE, wählen: CHOOSE, schenken: GIVE, kochen: 'dish', bezahlen: PAY,
      bestellen: 'food dish drink', besuchen: 'place person', lernen: 'lang lesson name way', buchen: BOOK, benutzen: USE,
      vergessen: FORGET, behalten: REMEMBER, kennen: 'person place lang way', erzählen: 'tale idea',
      verstehen: UNDERSTAND, erklären: EXPLAIN, lösen: 'issue situation', besprechen: DISCUSS, entwickeln: 'idea view',
      empfehlen: 'idea book watch advice', organisieren: ORGANISE, bewältigen: FACE, erreichen: 'goal deal', bekommen: OBTAIN,
      verbessern: IMPROVE, teilen: SHARE, überwinden: 'issue situation', leiten: MANAGE, bauen: 'idea job house',
      nutzen: 'chance', vernachlässigen: `${NEGLECT} person`, necken: 'person', hinterfragen: QUESTION,
      unterschätzen: 'issue risk situation', akzeptieren: FACE,
    },
  },
};
