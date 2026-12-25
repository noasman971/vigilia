/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Prime, hors ses psaumes : capitule, verset du répons bref, leçon brève, martyrologe (lot L14 ;
 * `docs/office.md`, section 9). Préfixe : `prime.`. Ses psaumes sont au lot L9, avec ceux des autres petites
 * heures (`rule-catalogue-office-minor-hours.ts`).
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans
 * `docs/office.md`. Chacune est notée une seule fois par heure (`notePrimeRule`).
 *
 * Le Code ne dit rien du contenu du martyrologe. Ses règles sont marquées propres à DO (`docs/fidelite.md`), faute de
 * pouvoir citer la seule source écrite relevée, les *Variationes in Martyrologio Romano* (AAS 52, 1960, p. 722-729), qui
 * n'a pas de sigle dans `citations.ts`. DO s'en écarte au moins trois fois : `docs/office.md`, section 9.
 */
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const variationes = (...numbers: string[]): RubricCitation[] =>
  numbers.map((number) => ({ source: 'VAR', number }));
const lines = (range: string): DoSourceCitation => ({
  file: 'web/cgi-bin/horas/specials/specprima.pl',
  lines: range,
});

export const PRIME_RULES = {
  'prime.fixed-chapter': {
    summary: 'Capitule de Prime : « Regi sæculorum », le même chaque jour.',
    citations: cr('241'),
    doSource: [lines('l. 62-75')],
    isDoOnly: false,
    decisionIds: [],
  },
  'prime.ordinary-verse': {
    summary: 'Répons bref de Prime : le verset « Qui sedes », celui de l’ordinaire.',
    citations: [...cr('244'), ...variationes('33')],
    doSource: [lines('l. 86-102, 130-138')],
    isDoOnly: false,
    decisionIds: [],
  },
  'prime.season-verse': {
    summary: 'Répons bref de Prime : le verset du temps.',
    citations: cr('244'),
    doSource: [lines('l. 116-138')],
    isDoOnly: false,
    decisionIds: [],
  },
  'prime.proper-verse': {
    summary: 'Répons bref de Prime : le verset propre de l’office.',
    citations: cr('244'),
    doSource: [lines('l. 92')],
    isDoOnly: false,
    decisionIds: [],
  },
  'prime.mystery-verse': {
    summary: 'Répons bref de Prime : le verset du mystère que nomme la règle de l’office.',
    citations: cr('244'),
    doSource: [lines('l. 118-138')],
    isDoOnly: false,
    decisionIds: [],
  },
  'prime.commemorated-verse': {
    summary: 'Répons bref de Prime : le verset du mystère que nomme la règle de la fête commémorée.',
    citations: [],
    doSource: [lines('l. 118-138')],
    isDoOnly: true,
    decisionIds: [],
  },
  'prime.season-lesson': {
    summary: 'Leçon brève de Prime : celle du temps.',
    citations: cr('210', '242'),
    doSource: [lines('l. 5-53')],
    isDoOnly: false,
    decisionIds: [],
  },
  'prime.martyrology-of-the-next-day': {
    summary: 'Martyrologe : celui du lendemain.',
    citations: [],
    doSource: [lines('l. 158-159')],
    isDoOnly: true,
    decisionIds: [],
  },
  'prime.martyrology-moon': {
    summary:
      'Martyrologe : le jour de la lune et l’année du lendemain suivent sa date, en des mots pris dans le code de Divinum Officium.',
    citations: [],
    doSource: [lines('l. 167-187, 701-730, 738-744, 746-788, 799-817')],
    isDoOnly: true,
    decisionIds: [],
  },
  'prime.martyrology-leap-day': {
    summary: 'Martyrologe du 24 février d’une année bissextile : la date et la lune, sans éloge.',
    citations: [],
    doSource: [lines('l. 238-239, 291')],
    isDoOnly: true,
    decisionIds: [],
  },
  'prime.martyrology-movable-announcement': {
    summary: 'Martyrologe : la fête mobile du lendemain est annoncée avant les autres.',
    citations: [],
    doSource: [lines('l. 149-156, 210')],
    isDoOnly: true,
    decisionIds: [],
  },
  'prime.martyrology-easter': {
    summary: 'Martyrologe du jour de Pâques : la Résurrection est annoncée en tête, le jour même.',
    citations: [],
    doSource: [lines('l. 149-156, 210')],
    isDoOnly: true,
    decisionIds: [],
  },
  'prime.martyrology-of-the-dead': {
    summary:
      'Martyrologe, à l’office des défunts : la Commémoration de tous les fidèles défunts est annoncée en tête.',
    citations: [],
    doSource: [lines('l. 152-155, 210')],
    isDoOnly: true,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
