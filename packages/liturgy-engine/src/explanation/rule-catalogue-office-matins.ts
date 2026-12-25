/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Matines : nocturnes, invitatoire, hymne, psaumes, versets, absolutions et bénédictions (lot L12 ; `docs/office.md`,
 * section 5). Leçons, répons et *Te Deum* : lot L13. Préfixe : `matins.`.
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans `docs/office.md`.
 * Chacune est notée une seule fois par heure pour les mêmes paramètres (`noteMatinsRule`).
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
    summary: 'Invitatoire : celui de l’office, ou de son commun.',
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
    summary: 'Hymne de Matines : celle de l’office, ou de son commun.',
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
    summary: 'Antiennes et psaumes de Matines : ceux de l’office, ou de son commun.',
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
  'matins.blessing-of-saint': {
    summary: 'Bénédiction du saint dont c’est la fête, d’après son titre et son commun.',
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
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
