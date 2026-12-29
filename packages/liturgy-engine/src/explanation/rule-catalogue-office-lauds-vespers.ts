/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Laudes et Vêpres : psaumes, capitule, hymne, verset, cantique, preces (lot L10 ; `docs/office.md`,
 * sections 4.2, 6.2 et 7). Préfixes : `lauds.`, `vespers.`.
 *
 * La plupart valent aux deux heures : écrites une fois (`SHARED_RULES`), elles portent le préfixe de chacune.
 * « Commun » chez DO : tout office que nomme le rang ou la [Rule], une fête comprise (octave de la Pentecôte : le dimanche ;
 * 13 janvier : l'Épiphanie ; Conversion de S. Paul, au jour empêché : la même fête). Une phrase ne dit « du commun » que d'un
 * fichier de `Commune/` (`isCommonOfSaints`) ; l'autre cas a sa règle, `cited-office-…`, qui nomme le fichier, ou se lit
 * dans `{source}` : « de l'office », « du commun (…) », « de …, que l'office de ce jour reprend » (`describeProperPlace`).
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans
 * `docs/office.md`. Chacune est notée une seule fois par heure (`noteMajorHourRule`).
 */
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const variationes = (number: string): RubricCitation => ({ source: 'VAR', number });
const lines = (file: string, range: string): DoSourceCitation => ({ file, lines: range });
const HYMNS = 'web/cgi-bin/horas/specials/hymni.pl';
const CHAPTERS = 'web/cgi-bin/horas/specials/capitulis.pl';
const PRECES = 'web/cgi-bin/horas/specials/preces.pl';

/** Règles dites de la même façon à Laudes et à Vêpres. */
const SHARED_RULES = {
  'psalter-psalms': {
    summary: 'Psaumes : ceux du jour de la semaine, au psautier.',
    citations: cr('166', '169', '171'),
    doSource: [lines('ps', 'l. 391-394, 518')],
    isDoOnly: false,
    decisionIds: [],
  },
  'sunday-psalms': {
    summary: 'Psaumes : ceux du dimanche, sous les antiennes de l’office.',
    citations: cr('166', '167', '168', '177'),
    doSource: [lines('ps', 'l. 493-509')],
    isDoOnly: false,
    decisionIds: [],
  },
  'own-psalms': {
    summary: 'Psaumes : ceux {source}, écrits avec ses antiennes.',
    citations: cr('167', '168', '177'),
    doSource: [lines('ps', 'l. 611-614')],
    isDoOnly: false,
    decisionIds: [],
  },
  'some-own-psalms': {
    summary:
      'Psaumes et cantiques : certains sont ceux {source}, écrits avec ses antiennes ; les autres, ceux du psautier.',
    citations: cr('173', '177'),
    doSource: [lines('ps', 'l. 611-614')],
    isDoOnly: false,
    decisionIds: [],
  },
  'proper-antiphons': {
    summary: 'Antiennes des psaumes : celles de l’office.',
    citations: cr('166', '167', '168', '177'),
    doSource: [lines('ps', 'l. 443-478')],
    isDoOnly: false,
    decisionIds: [],
  },
  'common-antiphons': {
    summary: 'Antiennes des psaumes : celles du commun ({file}).',
    citations: cr('167', '168', '177'),
    doSource: [lines('ps', 'l. 450-455, 470-478')],
    isDoOnly: false,
    decisionIds: [],
  },
  'cited-office-antiphons': {
    summary: 'Antiennes des psaumes : celles de {file}, que l’office de ce jour reprend.',
    citations: cr('167', '168', '177'),
    doSource: [lines('ps', 'l. 450-455, 470-478')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalter-antiphons': {
    summary: 'Antiennes des psaumes : celles du psautier.',
    citations: cr('166', '169', '171'),
    doSource: [lines('ps', 'l. 391-394')],
    isDoOnly: false,
    decisionIds: [],
  },
  'paschal-antiphon': {
    summary: 'Antienne des psaumes : un seul « Alleluia » pour les cinq, au temps pascal.',
    citations: cr('169', '171'),
    doSource: [lines('ps', 'l. 632-650')],
    isDoOnly: false,
    decisionIds: [],
  },
  'proper-chapter': {
    summary: 'Capitule : celui {source}.',
    citations: cr('241'),
    doSource: [lines(CHAPTERS, 'l. 5-37')],
    isDoOnly: false,
    decisionIds: [],
  },
  'season-chapter': {
    summary: 'Capitule : celui du temps, au psautier.',
    citations: cr('241'),
    doSource: [lines(CHAPTERS, 'l. 5-37')],
    isDoOnly: false,
    decisionIds: [],
  },
  'proper-hymn': {
    summary: 'Hymne : celle {source}.',
    citations: cr('167', '169', '185'),
    doSource: [lines(HYMNS, 'l. 67-104')],
    isDoOnly: false,
    decisionIds: [],
  },
  'season-hymn': {
    summary: 'Hymne : celle du temps ou du jour de la semaine, au psautier.',
    citations: cr('166', '171', '185'),
    doSource: [lines(HYMNS, 'l. 106-121')],
    isDoOnly: false,
    decisionIds: [],
  },
  'proper-versicle': {
    summary: 'Verset : celui {source}.',
    citations: cr('167', '169', '204'),
    doSource: [lines('sp', 'l. 582-627')],
    isDoOnly: false,
    decisionIds: [],
  },
  // DO met à Laudes le verset des Vêpres de l'Ascension, et à Vêpres celui de ses Laudes. VAR n. 30a demande ceux de la fête,
  // à leur heure : ADR 0010, section 10, point 32.
  'sunday-after-ascension-versicle': {
    summary:
      'Verset : celui que Divinum Officium écrit pour ce dimanche. Les féries voisines disent celui de l’Ascension, à son heure.',
    citations: [],
    doSource: [lines('sp', 'l. 582-627')],
    isDoOnly: true,
    decisionIds: [],
  },
  'psalter-versicle': {
    summary: 'Verset : celui du temps, au psautier.',
    citations: cr('166', '171', '204'),
    doSource: [lines('sp', 'l. 582-627, 646-660')],
    isDoOnly: false,
    decisionIds: [],
  },
  'proper-canticle-antiphon': {
    summary: 'Antienne du cantique : celle {source}.',
    citations: cr('166', '167', '169', '190'),
    doSource: [lines('ho', 'l. 547-565'), lines('sp', 'l. 582-627')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalter-canticle-antiphon': {
    summary: 'Antienne du cantique : celle du psautier.',
    citations: cr('171', '190'),
    doSource: [lines('ho', 'l. 547-565'), lines('sp', 'l. 582-627, 646-660')],
    isDoOnly: false,
    decisionIds: [],
  },
  'ferial-preces': {
    summary: 'Preces fériales : dites à cette heure.',
    citations: cr('260'),
    doSource: [lines(PRECES, 'l. 16-36'), lines('hc', 'l. 1636-1651')],
    isDoOnly: false,
    decisionIds: [],
  },
  'without-preces': {
    summary: 'Pas de preces : elles ne se disent qu’à certains jours de pénitence, à l’office du temps.',
    citations: cr('260'),
    doSource: [lines(PRECES, 'l. 16-36'), lines('hc', 'l. 1636-1651')],
    isDoOnly: false,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/** Fin du nom d'une règle des deux heures. */
type SharedRuleName = keyof typeof SHARED_RULES;

/** Règles communes, sous le préfixe d'une heure. */
function prefixSharedRules<const Prefix extends 'lauds' | 'vespers'>(prefix: Prefix) {
  const entries = Object.entries(SHARED_RULES).map(([name, rule]) => [`${prefix}.${name}`, rule]);
  return Object.fromEntries(entries) as Record<`${Prefix}.${SharedRuleName}`, RuleCatalogueEntry>;
}

export const LAUDS_AND_VESPERS_RULES = {
  ...prefixSharedRules('lauds'),
  ...prefixSharedRules('vespers'),
  'lauds.second-scheme-psalms': {
    summary: 'Psaumes de Laudes : ceux du jour de la semaine, second schéma du psautier.',
    citations: cr('197'),
    doSource: [lines('ps', 'l. 391-394'), lines('hc', 'l. 1971-1985')],
    isDoOnly: false,
    decisionIds: [],
  },
  'lauds.late-advent-antiphons': {
    summary: 'Antiennes de Laudes : celles du jour de la semaine, du 17 au 23 décembre.',
    citations: cr('171'),
    doSource: [lines('ps', 'l. 402-409')],
    isDoOnly: false,
    decisionIds: [],
  },
  'lauds.winter-hymn': {
    summary: 'Hymne de Laudes, le dimanche : celle de la saison d’hiver.',
    citations: cr('166', '185'),
    doSource: [lines(HYMNS, 'l. 106-121')],
    isDoOnly: false,
    decisionIds: [],
  },
  'lauds.late-advent-antiphon': {
    summary: 'Antienne du « Benedictus » : celle des 21 et 23 décembre.',
    citations: cr('171'),
    doSource: [lines('ho', 'l. 486-493')],
    isDoOnly: false,
    decisionIds: [],
  },
  'vespers.fifth-psalm': {
    summary: 'Cinquième psaume des Vêpres : le psaume {number}, que la règle de l’office donne.',
    citations: cr('167', '177'),
    doSource: [lines('ps', 'l. 565-594')],
    isDoOnly: false,
    decisionIds: [],
  },
  'vespers.common-fifth-psalm': {
    summary: 'Cinquième psaume des Vêpres : le psaume {number}, que la règle du commun ({file}) donne.',
    citations: cr('167', '177'),
    doSource: [lines('ps', 'l. 565-594')],
    isDoOnly: false,
    decisionIds: [],
  },
  'vespers.cited-office-fifth-psalm': {
    summary:
      'Cinquième psaume des Vêpres : le psaume {number}, donné par la règle de {file}, que l’office de ce jour reprend.',
    citations: cr('167', '177'),
    doSource: [lines('ps', 'l. 565-594')],
    isDoOnly: false,
    decisionIds: [],
  },
  'vespers.great-antiphon': {
    summary: 'Antienne du « Magnificat » : la grande antienne « O » du jour, du 17 au 23 décembre.',
    citations: cr('166', '171'),
    doSource: [lines('ho', 'l. 486-493')],
    isDoOnly: false,
    decisionIds: [],
  },
  'vespers.ascension-antiphon': {
    summary:
      'Antienne du « Magnificat », un vendredi entre l’Ascension et la Pentecôte : celle de l’Ascension, comme DO.',
    citations: [...cr('76a'), variationes('29a')],
    doSource: [lines('sp', 'l. 582-627')],
    isDoOnly: false,
    decisionIds: ['fridayBeforePentecostMagnificat'],
  },
  'vespers.preceding-sunday-antiphon': {
    summary:
      'Antienne du « Magnificat », un vendredi entre l’Ascension et la Pentecôte : celle des IIes Vêpres du dimanche d’avant.',
    citations: [...cr('194'), variationes('26')],
    doSource: [lines('sp', 'l. 582-627')],
    isDoOnly: false,
    decisionIds: ['fridayBeforePentecostMagnificat'],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
