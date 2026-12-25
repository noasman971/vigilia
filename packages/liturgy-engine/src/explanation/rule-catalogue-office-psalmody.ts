/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Texte des psaumes : doxologie, intonation, alléluias ajoutés ou ôtés (lot L5 ; `docs/office.md`,
 * sections 4.3 à 4.5). Préfixe : `psalmody.`.
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans
 * `docs/office.md`. Chacune est notée une seule fois par heure (`notePsalmodyRule`).
 */
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const lines = (file: string, range: string): DoSourceCitation => ({ file, lines: range });
const LANGUAGE_TOOLS = 'web/cgi-bin/DivinumOfficium/LanguageTextTools.pm';

export const PSALMODY_RULES = {
  'psalmody.antiphon-resumption': {
    summary: 'Psaume {psalm} : il commence par les mots de son antienne ; « ‡ » marque où le reprendre.',
    citations: cr('198'),
    doSource: [lines('ho', 'l. 240-299'), lines('hs', 'l. 652-656')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalmody.benedicite-without-gloria': {
    summary: 'Cantique « Benedicite » : dit sans Gloria Patri.',
    citations: cr('201'),
    doSource: [lines('hs', 'l. 696-700')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalmody.triduum-without-gloria': {
    summary: 'Triduum sacré : psaumes et cantiques dits sans Gloria Patri.',
    citations: cr('201'),
    doSource: [lines('ho', 'l. 224-236'), lines('hs', 'l. 89-91')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalmody.requiem-instead-of-gloria': {
    summary: 'Office des défunts : « Requiem æternam » à la place du Gloria Patri.',
    citations: cr('201', '230'),
    doSource: [lines('ho', 'l. 301-318'), lines('hs', 'l. 89-92')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalmody.passiontide-responsory-without-gloria': {
    summary: 'Office du temps de la Passion : répons dits sans Gloria Patri.',
    citations: cr('230', '245'),
    doSource: [lines('hs', 'l. 97-101')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalmody.passiontide-invitatory-without-gloria': {
    summary: 'Office du temps de la Passion : invitatoire dit sans Gloria Patri.',
    citations: [],
    doSource: [lines('hs', 'l. 103-108'), lines('sm', 'l. 106-116')],
    isDoOnly: true,
    decisionIds: [],
  },
  'psalmody.laus-tibi': {
    summary: 'De la Septuagésime à la Semaine sainte : « Laus tibi, Domine » à la place d’« Alleluia ».',
    citations: [],
    doSource: [lines('hs', 'l. 64-85'), lines('ho', 'l. 214-222')],
    isDoOnly: true,
    decisionIds: [],
  },
  'psalmody.benedicamus-alleluia': {
    summary: 'Benedicamus Domino : « alleluia, alleluia » ajouté au verset et à la réponse.',
    citations: [],
    doSource: [lines('hs', 'l. 160-179'), lines('ho', 'l. 214-222')],
    isDoOnly: true,
    decisionIds: [],
  },
  'psalmody.paschal-antiphon-alleluia': {
    summary: 'Temps pascal : « alleluia » ajouté à la fin des antiennes qui n’en ont pas.',
    citations: cr('195'),
    doSource: [lines('ho', 'l. 668-684'), lines(LANGUAGE_TOOLS, 'l. 77-95')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalmody.paschal-verse-alleluia': {
    summary: 'Temps pascal : « alleluia » ajouté au verset et à sa réponse, s’ils n’en ont pas.',
    citations: cr('206'),
    doSource: [lines('ho', 'l. 688-701'), lines(LANGUAGE_TOOLS, 'l. 77-95')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalmody.alleluia-omitted': {
    summary: 'De la Septuagésime au samedi de la Passion : « alleluia » ôté.',
    citations: cr('195'),
    doSource: [lines('horas/webdia.pl', 'l. 683-684'), lines(LANGUAGE_TOOLS, 'l. 38-51')],
    isDoOnly: false,
    decisionIds: [],
  },
  'psalmody.holy-week-alleluia-omitted': {
    summary: 'Semaine sainte, jusqu’au Vendredi saint : « alleluia » ôté des antiennes.',
    citations: cr('195'),
    doSource: [lines('horas/webdia.pl', 'l. 683-684')],
    isDoOnly: false,
    decisionIds: ['holyWeekAntiphonAlleluia'],
  },
  'psalmody.holy-week-alleluia-kept': {
    summary: 'Semaine sainte : « alleluia » d’une antienne gardé, comme chez Divinum Officium.',
    citations: [],
    doSource: [lines('horas/webdia.pl', 'l. 683-684')],
    isDoOnly: true,
    decisionIds: ['holyWeekAntiphonAlleluia'],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
