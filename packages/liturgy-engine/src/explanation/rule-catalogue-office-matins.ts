/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Matines : nocturnes, invitatoire, hymne, psaumes, versets, absolutions et bénédictions (lot L12), leçons, répons et
 * *Te Deum* (lot L13 ; `docs/office.md`, section 5). Préfixe : `matins.`.
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans `docs/office.md`.
 * Chacune est notée une seule fois par heure pour les mêmes paramètres (`noteMatinsRule`). « Commun », dans le nom d'une
 * règle, a le sens de DO : tout office cité. La phrase dit lequel (`{source}`, `describeProperPlace`).
 */
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const changes = (number: string): RubricCitation => ({ source: 'VAR', number });
const lines = (range: string): DoSourceCitation => ({ file: 'sm', lines: range });

export const MATINS_RULES = {
  'matins.three-nocturns': {
    summary: 'Matines à trois nocturnes : neuf psaumes et neuf leçons.',
    citations: cr('161'),
    doSource: [lines('l. 334-369, 1546-1574')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.one-nocturn': {
    summary: 'Matines à un seul nocturne : neuf psaumes et trois leçons.',
    citations: cr('162'),
    doSource: [lines('l. 371-464, 1546-1574')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.three-psalms': {
    summary:
      'Matines de Pâques, de la Pentecôte et de leurs octaves : un seul nocturne, trois psaumes et trois leçons.',
    citations: cr('163'),
    doSource: [lines('l. 371-464')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.invitatory-of-office': {
    summary: 'Invitatoire : celui {source}.',
    citations: cr('167', '169', '184'),
    doSource: [lines('l. 53-78')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.invitatory-of-season': {
    summary: 'Invitatoire : celui du temps.',
    citations: cr('166', '171', '184'),
    doSource: [lines('l. 26-52')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.invitatory-of-weekday': {
    summary: 'Invitatoire : celui du jour de la semaine, au psautier.',
    citations: cr('166', '171', '184'),
    doSource: [lines('l. 26-52')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.invitatory-septuagesima-form': {
    summary:
      'Psaume 94 des dimanches de la Septuagésime, de la Sexagésime et de la Quinquagésime : début abrégé.',
    citations: cr('182'),
    doSource: [lines('l. 101-105')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.invitatory-passiontide-form': {
    summary: 'Psaume 94 au temps de la Passion : une strophe abrégée, que l’antienne remplace.',
    citations: cr('182'),
    doSource: [lines('l. 106-115')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.invitatory-monday-form': {
    summary: 'Psaume 94 du lundi, au psautier : début abrégé, que l’antienne remplace.',
    citations: cr('182'),
    doSource: [lines('l. 116-122')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.hymn-of-office': {
    summary: 'Hymne de Matines : celle {source}.',
    citations: cr('167', '169', '185'),
    doSource: [lines('l. 152-176')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.confessor-hymn': {
    summary: 'Hymne des confesseurs : le troisième vers est toujours « Méruit suprémos laudis honóres ».',
    citations: [...cr('167', '169', '185'), changes('59')],
    doSource: [lines('l. 158-159'), { file: 'sp', lines: 'l. 535-540' }],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.hymn-of-season': {
    summary: 'Hymne de Matines : celle du temps.',
    citations: cr('166', '171', '185'),
    doSource: [lines('l. 177-200')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.hymn-of-weekday': {
    summary: 'Hymne de Matines : celle du jour de la semaine, au psautier.',
    citations: cr('166', '171', '185'),
    doSource: [lines('l. 177-200')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.psalms-of-weekday': {
    summary: 'Psaumes de Matines : ceux du jour de la semaine, au psautier.',
    citations: cr('166', '169', '171', '196'),
    doSource: [lines('l. 236-246')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.psalms-of-advent-sunday': {
    summary: 'Psaumes de Matines : ceux du dimanche, avec les antiennes de l’Avent.',
    citations: cr('166', '196'),
    doSource: [lines('l. 249-256')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.psalms-of-penitential-wednesday': {
    summary:
      'Psaumes de Matines du mercredi, second schéma : le psaume 49 en trois parts, sans le psaume 50.',
    citations: cr('197'),
    doSource: [lines('l. 258-262')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.psalms-of-office': {
    summary: 'Antiennes et psaumes de Matines : ceux {source}.',
    citations: [...cr('167', '169', '175', '177'), changes('40')],
    doSource: [lines('l. 284-291, 1969-2015')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.special-antiphon': {
    summary: 'Une antienne de Matines est remplacée par celle que l’office écrit pour ce jour.',
    citations: cr('167'),
    doSource: [lines('l. 297-312')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.paschal-sunday-antiphon': {
    summary: 'Dimanche du temps pascal : une seule antienne pour les neuf psaumes.',
    citations: cr('166'),
    doSource: [lines('l. 1681-1696')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.paschal-alleluia-antiphon': {
    summary: 'Temps pascal : « Alleluia » est l’antienne de tous les psaumes du nocturne.',
    citations: [...cr('169', '171'), changes('30')],
    doSource: [lines('l. 1658-1666')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.paschal-first-antiphon': {
    summary: 'Fête du temps pascal : la première antienne de chaque nocturne sert à tous ses psaumes.',
    citations: [],
    doSource: [lines('l. 1667-1680')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.versicle-of-sunday': {
    summary: 'Verset du nocturne unique : celui du dimanche, au psautier.',
    citations: cr('166c', '204'),
    doSource: [lines('l. 264-283, 429-433')],
    isDoOnly: false,
    decisionIds: ['singleNocturnSundayVersicle'],
  },
  'matins.versicle-of-season': {
    summary: 'Verset du nocturne : celui du temps, selon le jour de la semaine.',
    citations: cr('171', '204'),
    doSource: [lines('l. 264-283, 429-433')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.versicle-of-christmastide': {
    summary:
      'Du 2 au 12 janvier : le verset du nocturne est celui de Noël ou de l’Épiphanie, selon le jour de la semaine.',
    citations: [],
    doSource: [lines('l. 264-283, 429-433')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.last-versicle': {
    summary: 'Verset du nocturne unique : le dernier de sa liste de psaumes.',
    citations: [...cr('169', '171', '175', '204'), changes('40')],
    doSource: [lines('l. 429-433')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.versicle-of-christmas-eve': {
    summary: 'Vigile de Noël : le verset du nocturne lui est propre.',
    citations: [...cr('173', '204'), changes('19')],
    doSource: [lines('l. 439-443')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.versicle-of-paschaltide': {
    summary:
      'Temps pascal : le verset du nocturne est celui du psautier pascal, selon le jour de la semaine.',
    citations: cr('166', '171', '204'),
    doSource: [lines('l. 376-385')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.versicle-of-ascensiontide': {
    summary:
      'De l’Ascension à la vigile de la Pentecôte : le verset du nocturne est l’un de ceux de la fête, selon le jour de la semaine.',
    citations: [],
    doSource: [lines('l. 376-380')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.without-blessings': {
    summary: 'Ni absolution ni bénédictions avant les leçons.',
    citations: cr('208'),
    doSource: [lines('l. 673-691')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.blessings-of-our-lady': {
    summary: 'Office de la Sainte Vierge le samedi : absolution et bénédictions propres.',
    citations: cr('209'),
    doSource: [lines('l. 567-574')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.blessings-of-christmas': {
    summary: 'Noël : bénédictions propres au troisième nocturne.',
    citations: cr('209'),
    doSource: [lines('l. 515-519')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.blessings-of-sunday': {
    summary: 'Dimanche : « Per evangélica dicta » avant la troisième leçon, homélie sur l’évangile.',
    citations: cr('166c', '208'),
    doSource: [lines('l. 634-636')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.blessing-of-gospel': {
    summary: '« Evangélica léctio » avant la première leçon d’une homélie sur l’évangile.',
    citations: cr('208'),
    doSource: [lines('l. 533-539, 618-623')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.gospel-blessing-on-rogation-monday': {
    summary:
      'Lundi des Rogations : « Evangélica léctio » avant la première leçon, qui n’est plus une homélie mais l’Écriture du jour.',
    citations: [],
    doSource: [lines('l. 618-623')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.blessing-of-saint': {
    summary: 'Bénédiction du saint dont c’est la fête, d’après le titre et la ligne de rang de l’office.',
    citations: cr('208'),
    doSource: [lines('l. 478-494, 520-530, 639-642')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.blessing-of-basilica': {
    summary:
      'Dédicace d’une basilique : la deuxième bénédiction reste « Divínum auxílium » et ne nomme aucun saint.',
    citations: [],
    doSource: [lines('l. 486')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.blessings-of-weekday': {
    summary: 'Bénédictions du nocturne qui revient au jour de la semaine.',
    citations: cr('208'),
    doSource: [lines('l. 652-657')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.weekday-blessings-on-carmel-saturday': {
    summary:
      '16 juillet, un samedi : absolution et bénédictions du nocturne qui revient au jour de la semaine, et non celles de la Sainte Vierge.',
    citations: [],
    doSource: [lines('l. 567, 652-657')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.lessons-of-office': {
    summary: 'Leçons du nocturne {nocturn} : celles de l’office.',
    citations: cr('217', '218', '219', '220', '221', '222', '224'),
    doSource: [lines('l. 928-939')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.lessons-of-common': {
    summary: 'Leçons du nocturne {nocturn} : celles {source}.',
    citations: cr('217', '218', '219', '221'),
    doSource: [lines('l. 940-1006, 1059-1076')],
    isDoOnly: false,
    decisionIds: [],
  },
  // Un seul nocturne : la 3e leçon est l'ancienne 7e, ou l'ancienne 4e. Les IIe et IIIe nocturnes n'existent pas.
  'matins.third-lesson-of-office': {
    summary: 'Un seul nocturne : la troisième leçon est celle de l’office.',
    citations: cr('220b', '221b'),
    doSource: [lines('l. 756-779, 928-939')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.third-lesson-of-common': {
    summary: 'Un seul nocturne : la troisième leçon est celle {source}.',
    citations: cr('221b'),
    doSource: [lines('l. 756-779, 940-1006, 1059-1076')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.lessons-of-scripture': {
    summary: 'Leçons du nocturne {nocturn} : l’Écriture du jour.',
    citations: cr('212', '220', '221', '222'),
    doSource: [lines('l. 822-848, 867-884, 1008-1042')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.lessons-of-christmas': {
    summary:
      'Temps de Noël : l’Écriture du Ier nocturne est celle de Noël, ou celle du jour au temps de Noël.',
    citations: cr('176', '212', '217', '220'),
    doSource: [lines('l. 818-820, 1700-1741')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.second-lesson-joined': {
    summary: 'Un seul nocturne : la deuxième leçon réunit les anciennes deuxième et troisième.',
    citations: cr('220a', '221a'),
    doSource: [lines('l. 1051-1056, 1946-1960')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.second-lesson-alone': {
    summary: 'Un seul nocturne : la deuxième leçon se dit seule, l’office n’ayant pas d’ancienne troisième.',
    citations: [],
    doSource: [lines('l. 1051-1056, 1946-1960')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.sunday-homily': {
    summary: 'Dimanche : la troisième leçon est la première de l’homélie sur l’évangile.',
    citations: cr('220b'),
    doSource: [lines('l. 756-758')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.abridged-lesson': {
    summary: 'Fête de IIIe classe : la troisième leçon est la leçon abrégée du saint.',
    citations: cr('221b'),
    doSource: [lines('l. 759-776, 1285-1289')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.second-nocturn-joined': {
    summary:
      'Fête de IIIe classe sans leçon abrégée : la troisième leçon réunit celles de l’ancien IIe nocturne.',
    citations: cr('221b'),
    doSource: [lines('l. 759-776, 1290-1305')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.lesson-of-saint-paul': {
    summary: '25 janvier : troisième leçon de la Conversion de S. Paul.',
    citations: cr('221b'),
    doSource: [lines('l. 1285-1306')],
    isDoOnly: false,
    decisionIds: ['conversionOfSaintPaulLesson'],
  },
  'matins.lesson-of-month': {
    summary: 'Office de la Sainte Vierge le samedi : la troisième leçon est celle du mois.',
    citations: [],
    doSource: [lines('l. 722-727, 1078-1083')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.scripture-before-january-13': {
    summary:
      '12 janvier, veille du Ier dimanche après l’Épiphanie : la troisième leçon redit le début de la Ire épître aux Corinthiens, ou poursuit l’Écriture du jour.',
    citations: cr('213'),
    doSource: [lines('l. 886-903, 1745-1888')],
    isDoOnly: false,
    decisionIds: ['january12Scripture'],
  },
  'matins.epistle-beginning': {
    summary:
      'Dimanche dont la veille ouvrait déjà l’épître d’un apôtre : la première leçon et le début de la deuxième sont pris au lundi, ou restent ceux du dimanche.',
    citations: cr('212', '220a'),
    doSource: [lines('l. 905-913, 1892-1942')],
    isDoOnly: false,
    decisionIds: ['saintJamesEpistleBeginning'],
  },
  'matins.scripture-of-apostle': {
    summary: 'Fête d’un apôtre : l’Écriture du jour, si elle est de lui, passe avant les leçons de sa fête.',
    citations: [],
    doSource: [lines('l. 905-913, 1916-1921')],
    isDoOnly: true,
    decisionIds: [],
  },
  'matins.responsories-with-lessons': {
    summary: 'Répons : pris avec les leçons.',
    citations: cr('227', '232', '233', '234', '236'),
    doSource: [lines('l. 1350-1351, 1370-1375')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.responsories-of-office': {
    summary: 'Répons : ceux {source}.',
    citations: cr('232', '235'),
    doSource: [lines('l. 1376-1379, 1385-1395')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.responsories-of-weekday': {
    summary: 'Répons : ceux du jour, que la règle de l’office demande.',
    citations: cr('234', '236'),
    doSource: [lines('l. 1352-1369')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.third-responsory': {
    summary: 'Un seul nocturne : après la deuxième leçon, l’ancien troisième répons.',
    citations: cr('233b', '234b'),
    doSource: [lines('l. 1346-1348')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.ninth-responsory': {
    summary: 'Dimanche sans Te Deum : après la troisième leçon, l’ancien neuvième répons.',
    citations: cr('233c', '239'),
    doSource: [lines('l. 1342-1344')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.responsory-alleluia': {
    summary: 'Temps pascal : « Allelúja » à la fin du répons.',
    citations: cr('229'),
    doSource: [lines('l. 708-718, 1396')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.responsory-gloria': {
    summary: 'Dernier répons du nocturne : « Glória Patri », et la reprise.',
    citations: cr('230', '233b'),
    doSource: [lines('l. 1580-1649')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.te-deum': {
    summary: '« Te Deum » après la dernière leçon, à la place du répons.',
    citations: cr('226', '237'),
    doSource: [lines('l. 1496-1527')],
    isDoOnly: false,
    decisionIds: [],
  },
  'matins.te-deum-omitted': {
    summary: 'Pas de « Te Deum » : un répons après la dernière leçon.',
    citations: cr('238', '239'),
    doSource: [lines('l. 1496-1527')],
    isDoOnly: false,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
