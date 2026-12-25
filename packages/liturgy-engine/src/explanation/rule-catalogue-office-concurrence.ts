/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Concurrence : choix de l'office de Vêpres et de Complies, mémoire de l'autre office (lots L6 et L7 ;
 * `docs/office.md`, sections 2 et 3). Préfixe : `concurrence.`.
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans `docs/office.md`.
 *
 * Le soir, l'explication a trois parties, dans l'ordre : `concurrence.next-day`, puis les étapes du lendemain ;
 * `concurrence.same-day`, puis celles du jour ; enfin la règle qui choisit, avec les deux offices comparés
 * (`sameDay`, `next`). « Rien du jour » parle de l'office du jour : une férie privilégiée qu'il commémorait peut
 * garder sa mémoire (lot L7).
 */
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const hc = (lines: string): DoSourceCitation[] => [{ file: 'hc', lines }];

export const CONCURRENCE_RULES = {
  'concurrence.next-day': {
    summary: 'Lendemain, vu de la veille pour ses premières Vêpres.',
    citations: cr('103'),
    doSource: hc('l. 294-320, 941-956'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.same-day': {
    summary: 'Jour, vu à ses secondes Vêpres.',
    citations: cr('103'),
    doSource: hc('l. 321-359, 958-960'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.eve-of-all-souls': {
    summary: '1er novembre au soir : l’office des défunts ({file}) n’a pas de premières Vêpres.',
    citations: [{ source: 'VAR', number: '58' }],
    doSource: hc('l. 307-311'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.eve-of-christmas-vigil': {
    summary: '23 décembre au soir : la vigile de Noël ({file}) n’a pas de premières Vêpres.',
    citations: cr('13', '30a', '34'),
    doSource: hc('l. 314-320'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.vigil-ends-before-vespers': {
    summary: 'La vigile ({file}) n’a pas de secondes Vêpres.',
    citations: cr('34'),
    doSource: hc('l. 329-330, 344-347'),
    isDoOnly: false,
    decisionIds: [],
  },
  // Mémoire ordinaire (fin du n. 108). Où elle se dit : n. 109, absent de la traduction de l'aide de DO, donc ni lu ni cité.
  'concurrence.low-rank-ends-before-vespers': {
    summary: '{file} : pas de Vêpres, son rang est trop bas.',
    citations: cr('108'),
    doSource: hc('l. 338, 344-347'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.all-souls-on-saturday': {
    summary: '2 novembre un samedi : l’office des défunts ({file}) finit après None.',
    citations: [{ source: 'VAR', number: '58' }],
    doSource: hc('l. 348-355'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.epiphany-at-second-vespers': {
    summary:
      'Dimanche dans la semaine de l’Épiphanie : mémoire de l’Épiphanie ({file}) à ses secondes Vêpres.',
    citations: [],
    doSource: hc('l. 772-778'),
    isDoOnly: true,
    decisionIds: [],
  },
  'concurrence.no-first-vespers': {
    summary: 'Vêpres du jour ({sameDay}) : le lendemain ({next}) n’a pas de premières Vêpres.',
    citations: cr('13', '27', '34', '37'),
    doSource: hc('l. 1042-1138'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.new-year-day-kept': {
    summary: '1er janvier au soir : Vêpres du jour ({sameDay}), sans mémoire du lendemain ({next}).',
    citations: cr('104', '112a'),
    doSource: hc('l. 1072, 1120-1139'),
    isDoOnly: false,
    decisionIds: [],
  },
  // DO range l'office de la Vierge le samedi avec le temporal : la phrase ne dit pas « deux offices du temps ».
  'concurrence.temporal-next-day': {
    summary: 'Premières Vêpres du lendemain ({next}), rien de l’office du jour ({sameDay}).',
    citations: cr('13', '27', '37', '104'),
    doSource: hc('l. 1140-1164'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.temporal-same-day': {
    summary: 'Deux offices du temps : Vêpres du jour ({sameDay}), rien du lendemain ({next}).',
    citations: cr('104'),
    doSource: hc('l. 1140-1143, 1165-1176'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.first-class-feast-before-sunday': {
    summary: 'Même classe : Vêpres de la fête ({sameDay}), mémoire du dimanche ({next}).',
    citations: cr('105'),
    doSource: hc('l. 1213-1230'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.christmas-before-sunday': {
    summary: 'Noël un samedi : Vêpres de Noël ({sameDay}), sans mémoire du dimanche ({next}).',
    citations: cr('104', '112b'),
    doSource: hc('l. 1231-1233'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.next-day-too-low': {
    summary: 'Vêpres du jour ({sameDay}), rien du lendemain ({next}), de classe trop basse.',
    citations: cr('104'),
    doSource: hc('l. 1231-1233'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.lords-feasts-first-kept': {
    summary: 'Deux fêtes du Seigneur : Vêpres du jour ({sameDay}), rien du lendemain ({next}).',
    citations: cr('104', '112a'),
    doSource: hc('l. 1235-1242'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.lords-feast-before-sunday': {
    summary: 'Vêpres de la fête du Seigneur ({sameDay}), sans mémoire du dimanche ({next}).',
    citations: cr('105', '112b'),
    doSource: hc('l. 1244-1247'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.sacred-heart-before-precious-blood': {
    summary: 'Vêpres du Sacré-Cœur ({sameDay}), rien du Précieux Sang ({next}).',
    citations: cr('112a'),
    doSource: hc('l. 1254-1255'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.same-day-too-low': {
    summary: 'Premières Vêpres du lendemain ({next}), rien du jour ({sameDay}), de rang trop bas.',
    citations: cr('104'),
    doSource: hc('l. 1267-1268'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.sunday-or-lords-feast-next': {
    summary: 'Premières Vêpres du dimanche ou de la fête du Seigneur ({next}), rien du jour ({sameDay}).',
    citations: cr('104', '112b'),
    doSource: hc('l. 1270-1274'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.first-class-next': {
    summary: 'Premières Vêpres de la fête de Ire classe ({next}), rien du jour ({sameDay}).',
    citations: cr('104'),
    doSource: hc('l. 1276-1280'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.christmas-or-new-year-eve': {
    summary: 'Premières Vêpres de Noël ou du 1er janvier ({next}), rien du jour ({sameDay}).',
    citations: cr('104', '112a'),
    doSource: hc('l. 1282-1283'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.same-day-with-memory': {
    summary: 'Vêpres du jour ({sameDay}), mémoire du lendemain ({next}).',
    citations: cr('104', '105'),
    doSource: hc('l. 1345-1353'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.next-day-with-memory': {
    summary: 'Premières Vêpres du lendemain ({next}), mémoire du jour ({sameDay}).',
    citations: cr('104'),
    doSource: hc('l. 1400-1411'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.day-memory-without-vespers': {
    summary: 'Pas de mémoire aux Vêpres : {file}.',
    citations: cr('108', '111a', '111b'),
    doSource: hc('l. 1473-1545'),
    isDoOnly: false,
    decisionIds: [],
  },
  'concurrence.vespers-memories': {
    summary: 'Mémoires des Vêpres : {list}.',
    citations: cr('104', '105', '106', '111a', '111b', '111c', '111d'),
    doSource: [{ file: 'or', lines: 'l. 248-601' }],
    isDoOnly: false,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
