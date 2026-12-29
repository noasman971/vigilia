/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Psaumes de Prime ; Tierce, Sexte, None et Complies en entier (lot L9 seul ; `docs/office.md`, sections 4.1,
 * 6.3 et 9). Préfixes : `minorhour.`, `compline.`. Le reste de Prime : `rule-catalogue-office-prime.ts`.
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans
 * `docs/office.md`. Chacune est notée une seule fois par heure (`noteMinorHourRule`).
 */
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const lines = (file: string, range: string): DoSourceCitation => ({ file, lines: range });
const HYMNS = 'web/cgi-bin/horas/specials/hymni.pl';
const CHAPTERS = 'web/cgi-bin/horas/specials/capitulis.pl';

export const MINOR_HOUR_RULES = {
  'minorhour.weekday-psalms': {
    summary: 'Psaumes de la petite heure : ceux du jour de la semaine, au psautier.',
    citations: cr('168', '169', '171', '175'),
    doSource: [lines('ps', 'l. 92-121')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.sunday-psalms': {
    summary: 'Psaumes de la petite heure : ceux du dimanche.',
    citations: cr('166', '167', '172'),
    doSource: [lines('ps', 'l. 98-102')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.psalm-53-at-prime': {
    summary: 'Prime : le psaume 53 prend la place du premier psaume.',
    citations: cr('167', '172', '197'),
    doSource: [lines('ps', 'l. 122, 232-239, 290-294')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.athanasian-creed': {
    summary: 'Prime de la Trinité : le symbole de S. Athanase suit les psaumes.',
    citations: cr('203'),
    doSource: [lines('ps', 'l. 304-319')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.without-antiphon': {
    summary: 'Psaumes dits sans antienne.',
    citations: cr('190'),
    doSource: [lines('ps', 'l. 261-266')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.proper-antiphon': {
    summary: 'Antienne des psaumes : celle {source}, écrite pour cette heure.',
    citations: cr('166', '174'),
    doSource: [lines('ps', 'l. 215-216, 227-230')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.lauds-antiphon': {
    summary: 'Antienne des psaumes : l’antienne {number} de Laudes.',
    citations: cr('167', '172'),
    doSource: [lines('sp', 'l. 544-576')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.season-antiphon': {
    summary: 'Antienne des psaumes : celle du temps.',
    citations: cr('166', '171'),
    doSource: [lines('ps', 'l. 146-208')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.paschal-antiphon': {
    summary: 'Antienne des psaumes : « Alleluia » du temps pascal.',
    citations: cr('166', '168', '169', '171'),
    doSource: [lines('ps', 'l. 146-208')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.psalter-antiphon': {
    summary: 'Antienne des psaumes : celle du psautier.',
    citations: cr('166', '168', '169', '171', '175'),
    doSource: [lines('ps', 'l. 120')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.ordinary-hymn': {
    summary: 'Hymne : celle de l’ordinaire, la même chaque jour.',
    citations: cr('186'),
    doSource: [lines(HYMNS, 'l. 23-45')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.pentecost-hymn': {
    summary: 'Hymne de Tierce, à la Pentecôte et dans son octave : « Veni Creator ».',
    citations: cr('186'),
    doSource: [lines(HYMNS, 'l. 23-45')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.season-chapter': {
    summary: 'Capitule : celui du temps, au psautier.',
    citations: cr('241'),
    doSource: [lines(CHAPTERS, 'l. 228-257')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.proper-chapter': {
    summary: 'Capitule : celui {source}.',
    citations: cr('241'),
    doSource: [lines(CHAPTERS, 'l. 228-257')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.season-responsory': {
    summary: 'Répons bref et verset : ceux du temps, au psautier.',
    citations: cr('244'),
    doSource: [lines(CHAPTERS, 'l. 161-226')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.proper-responsory': {
    summary: 'Répons bref et verset : ceux {source}.',
    citations: cr('244'),
    doSource: [lines(CHAPTERS, 'l. 161-226')],
    isDoOnly: false,
    decisionIds: [],
  },
  'minorhour.proper-responsory-and-versicle': {
    summary: 'Répons bref : celui {responsorySource}. Verset : celui {versicleSource}.',
    citations: cr('244'),
    doSource: [lines(CHAPTERS, 'l. 161-226')],
    isDoOnly: false,
    decisionIds: [],
  },
  'compline.sunday-psalms': {
    summary: 'Psaumes de Complies : ceux du dimanche.',
    citations: cr('166', '167', '168', '172', '175'),
    doSource: [lines('ps', 'l. 98-119, 132-140')],
    isDoOnly: false,
    decisionIds: [],
  },
  'compline.weekday-psalms': {
    summary: 'Psaumes de Complies : ceux du jour de la semaine.',
    citations: cr('166', '169', '171'),
    doSource: [lines('ps', 'l. 92-121')],
    isDoOnly: false,
    decisionIds: [],
  },
  'compline.easter-canticle-antiphons': {
    summary: '« Nunc dimittis », dans l’octave de Pâques : « Alleluia » avant, « Hæc dies » après, comme DO.',
    citations: cr('190', '200'),
    doSource: [lines('ho', 'l. 515-577')],
    isDoOnly: false,
    decisionIds: ['easterOctaveNuncDimittis'],
  },
  'compline.easter-canticle-without-antiphon': {
    summary: '« Nunc dimittis », dans l’octave de Pâques : sans antienne.',
    citations: cr('190'),
    doSource: [lines('ho', 'l. 515-577')],
    isDoOnly: false,
    decisionIds: ['easterOctaveNuncDimittis'],
  },
  'compline.marian-antiphon': {
    summary: 'Antienne de la Sainte Vierge après Complies : « {antiphon} ».',
    citations: cr('181'),
    doSource: [lines('sp', 'l. 314-341')],
    isDoOnly: false,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
