/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Oraison et texte des mémoires, conclusions, litanies (lot L11 ; `docs/office.md`, section 8).
 * Préfixe : `oration.`.
 *
 * Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence dans `docs/office.md`.
 * Le jour des litanies est noté par `hour.greater-litanies` (lot L8) ; les mémoires qui se disent, par les règles des
 * lots P11 et L7.
 */
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const lines = (file: string, range: string): DoSourceCitation => ({ file, lines: range });

export const OFFICE_ORATION_RULES = {
  'oration.own-collect': {
    summary: 'Oraison de l’office lui-même ({file}).',
    citations: cr('167', '168', '169', '171', '248'),
    doSource: [lines('or', 'l. 63-77, 89-98')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.sunday-collect': {
    summary: 'Oraison du dimanche ({file}), que l’office de ce jour reprend.',
    citations: cr('171'),
    doSource: [lines('or', 'l. 44-61, 118-124')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.common-collect': {
    summary: 'L’office n’a pas d’oraison propre : celle du commun ({file}).',
    citations: cr('167', '168', '169'),
    doSource: [lines('or', 'l. 79-86, 106-116')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.cited-office-collect': {
    summary: 'L’office n’a pas d’oraison propre : celle de {file}, qu’il reprend.',
    citations: cr('167', '168', '169'),
    doSource: [lines('or', 'l. 79-86, 106-116')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.greeting-already-said': {
    summary: 'Après les prières, « Dómine, exáudi » vient d’être dit : il ne se redit pas avant l’oraison.',
    citations: cr('247'),
    doSource: [lines('or', 'l. 194-205')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.written-with-its-prayers': {
    summary:
      'L’office de ce jour écrit l’oraison avec ce qui l’entoure : ni « Dómine, exáudi », ni « Orémus » ajoutés.',
    citations: cr('173', '180'),
    doSource: [lines('or', 'l. 158-159')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.joined-apostle': {
    summary:
      'S. Pierre et S. Paul : l’oraison de l’autre apôtre se joint à celle du jour, sous une seule conclusion.',
    citations: cr('110', '249'),
    doSource: [lines('or', 'l. 220-227')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.joined-apostle-at-major-hours': {
    summary: 'S. Pierre et S. Paul : l’oraison de l’autre apôtre ne se dit qu’à Laudes et à Vêpres.',
    citations: cr('110'),
    doSource: [lines('or', 'l. 142-153')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.commemoration': {
    summary: 'Mémoire après l’oraison : antienne, verset et oraison ({title}).',
    citations: cr('251', '252'),
    doSource: [lines('or', 'l. 651-829')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.commemoration-from-common': {
    summary: 'Mémoire : {items} du commun ({file}).',
    citations: cr('252'),
    doSource: [lines('or', 'l. 696-722, 739, 776, 805-808')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.commemoration-from-cited-office': {
    summary: 'Mémoire : {items} de {file}, que l’office commémoré reprend.',
    citations: cr('252'),
    doSource: [lines('or', 'l. 696-722, 739, 776, 805-808')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.commemoration-from-psalter': {
    summary: 'Mémoire : {items} du psautier ou de l’ordinaire.',
    citations: cr('252'),
    doSource: [lines('or', 'l. 768-774, 781-795, 809')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.embedded-commemoration': {
    summary: 'Mémoire écrite dans l’office ({file}).',
    citations: cr('251', '252'),
    doSource: [lines('or', 'l. 269-338, 397-460, 508-577, 954-1146')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.vigil-commemoration': {
    summary: 'Mémoire d’une vigile : antienne et verset du psautier, oraison propre ({title}).',
    citations: cr('252'),
    doSource: [lines('or', 'l. 833-889')],
    isDoOnly: false,
    decisionIds: [],
  },
  'oration.single-conclusion': {
    summary: 'Mémoires : une seule conclusion, après la dernière.',
    citations: cr('249'),
    doSource: [lines('or', 'l. 607-618, 620-624, 630-649')],
    isDoOnly: false,
    decisionIds: [],
  },
  // Contre le n. 249 ; posé au propriétaire (docs/office.md, 8.3).
  'oration.two-conclusions': {
    summary: 'Mémoire à deux oraisons : la seconde garde sa conclusion, et une autre se dit à la fin.',
    citations: [],
    doSource: [lines('or', 'l. 620-624, 644-646')],
    isDoOnly: true,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
