/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Structure d'une heure : parties omises ou remplacées, heure écrite en entier, conclusion propre, litanies à Laudes
 * (lot L8 ; `docs/office.md`, sections 6.4, 8.3 et 11.3). Préfixe : `hour.`.
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans `docs/office.md`.
 * Chacune est notée une seule fois par heure pour les mêmes paramètres (`noteRuleOnce`).
 */
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const lines = (file: string, range: string): DoSourceCitation => ({ file, lines: range });

export const HOUR_STRUCTURE_RULES = {
  'hour.whole-hour-written': {
    summary: 'L’office de ce jour écrit cette heure en entier ({section}) : l’ordinaire ne sert pas.',
    citations: cr('173', '180'),
    doSource: [lines('sp', 'l. 37-38, 775-783'), lines('hs', 'l. 731-753')],
    isDoOnly: false,
    decisionIds: [],
  },
  'hour.section-omitted': {
    summary: '« {title} » omis : la règle de l’office de ce jour le demande.',
    citations: cr('173', '180', '181', '182', '185', '205', '240', '243', '260'),
    doSource: [lines('sp', 'l. 84-122')],
    isDoOnly: false,
    decisionIds: [],
  },
  'hour.versicle-instead-of-chapter': {
    summary: 'Ni capitule, ni hymne, ni répons bref : un verset en tient lieu.',
    citations: cr('185', '205', '240', '243'),
    doSource: [lines('sp', 'l. 58-82')],
    isDoOnly: false,
    decisionIds: [],
  },
  'hour.compline-without-chapter': {
    summary: 'Complies : ni capitule, ni répons bref, ni verset.',
    citations: cr('205', '240', '243'),
    doSource: [lines('sp', 'l. 70-82')],
    isDoOnly: false,
    decisionIds: [],
  },
  'hour.own-oration': {
    summary: 'Prime : l’oraison de l’office, au lieu de celle de l’ordinaire.',
    citations: cr('248'),
    doSource: [lines('sp', 'l. 254-280')],
    isDoOnly: false,
    decisionIds: [],
  },
  'hour.own-conclusion': {
    summary: 'L’heure finit comme l’office de ce jour l’écrit.',
    citations: cr('180'),
    doSource: [lines('sp', 'l. 379-385')],
    isDoOnly: false,
    decisionIds: [],
  },
  'hour.greater-litanies': {
    summary: 'Litanies majeures : les litanies des saints, à la fin de Laudes.',
    citations: cr('80', '84'),
    doSource: [lines('sp', 'l. 342-377')],
    isDoOnly: false,
    decisionIds: [],
  },
  'hour.april-rogation-litanies': {
    summary: 'Rogations en avril : litanies des saints à la fin de Laudes, {outcome}.',
    citations: cr('88', '90'),
    doSource: [lines('sp', 'l. 351, 356-377')],
    isDoOnly: false,
    decisionIds: ['aprilRogationLitanies'],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
