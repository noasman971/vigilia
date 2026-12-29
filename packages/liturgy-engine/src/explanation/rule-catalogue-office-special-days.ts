/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Jours à part et Petit Office : triduum, octaves, défunts, Noël, samedi de la Vierge (lots L15 et L16 ;
 * `docs/office.md`, sections 10 et 12). Préfixes : `specialday.`, `littleoffice.`.
 *
 * Presque tout ce qu'un jour à part a de propre suit les règles des autres lots : heure écrite en entier, partie omise ou
 * remplacée, conclusion propre (`hour.`), psaumes et antiennes (`matins.`, `lauds.`, `vespers.`, `minorhour.`). N'entre
 * ici que ce qu'aucune ne dit. Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 *
 * Petit Office : ni le Code ni les *Variationes* n'en parlent. Chaque règle `littleoffice.` est donc propre à DO, sans
 * numéro. Ce que ses heures font comme celles de l'office du jour garde les règles des autres lots.
 */
import type { DoSourceCitation } from './citations.ts';
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

/** Règle du Petit Office : un usage de DO, qu'aucune rubrique lue n'écrit. */
const littleOfficeRule = (
  summary: string,
  doSource: readonly DoSourceCitation[],
  decisionIds: RuleCatalogueEntry['decisionIds'] = [],
): RuleCatalogueEntry => ({ summary, citations: [], doSource, isDoOnly: true, decisionIds });

export const SPECIAL_DAY_RULES = {
  // Jeudi et Vendredi saints à Vêpres, Pâques à Matines et à Laudes : les seuls `[Prelude …]` de l'office.
  'specialday.prelude': {
    summary: 'Avant l’heure, une rubrique de l’office de ce jour : qui doit la dire, et qui ne la dit pas.',
    citations: [
      { source: 'CR', number: '173' },
      { source: 'CR', number: '237a' },
    ],
    doSource: [{ file: 'sp', lines: 'l. 124-129' }],
    isDoOnly: false,
    decisionIds: [],
  },
  'littleoffice.christmas-formulary': littleOfficeRule(
    'Petit Office, des Vêpres du 24 décembre au 2 février : formulaire de Noël ({file}).',
    [{ file: 'hc', lines: 'l. 1885-1889' }],
  ),
  'littleoffice.advent-formulary': littleOfficeRule(
    'Petit Office en Avent : formulaire de l’Avent ({file}).',
    [{ file: 'hc', lines: 'l. 1890-1891' }],
  ),
  'littleoffice.annunciation-formulary': littleOfficeRule(
    'Petit Office à l’Annonciation : formulaire de l’Avent ({file}).',
    [{ file: 'hc', lines: 'l. 1890-1891' }],
  ),
  'littleoffice.lent-formulary': littleOfficeRule(
    'Petit Office, de la Septuagésime au Samedi saint : formulaire du Carême ({file}).',
    [{ file: 'hc', lines: 'l. 1892-1893' }],
  ),
  'littleoffice.ordinary-formulary': littleOfficeRule(
    'Petit Office hors de l’Avent, du temps de Noël et du Carême : formulaire ordinaire ({file}).',
    [{ file: 'hc', lines: 'l. 1880-1895' }],
  ),
  'littleoffice.apart-from-the-day': littleOfficeRule(
    'Petit Office : ni le rang, ni le commun, ni les mémoires de l’office du jour. Ce que son formulaire n’écrit pas vient ' +
      'du commun de la Sainte Vierge ({commune}).',
    [{ file: 'hc', lines: 'l. 1896-1898, 1919-1933' }],
  ),
  'littleoffice.without-paschal-alleluia': littleOfficeRule(
    'Petit Office au temps pascal : aucun « Allelúja » ajouté aux antiennes ni aux versets. Ceux que son formulaire écrit ' +
      'pour ce temps se disent.',
    [
      { file: 'ho', lines: 'l. 739-743' },
      { file: 'sm', lines: 'l. 293-295, 376-384' },
    ],
  ),
  'littleoffice.te-deum-of-the-day': littleOfficeRule(
    'Petit Office : le « Te Deum », que son formulaire ôte, se dit si l’office du jour prend le commun de la Sainte Vierge.',
    [{ file: 'hc', lines: 'l. 1922' }],
    ['littleOfficeTeDeum'],
  ),
  'littleoffice.votive-nocturn': littleOfficeRule(
    'Petit Office : un seul nocturne de trois psaumes, le nocturne {nocturn} de sa liste, qui revient au jour de la semaine.',
    [{ file: 'sm', lines: 'l. 451-458' }],
  ),
  'littleoffice.versicle-of-paschal-octaves': littleOfficeRule(
    'Petit Office, octaves de Pâques et de la Pentecôte : le verset du nocturne est le premier de sa liste de psaumes.',
    [{ file: 'sm', lines: 'l. 445-449' }],
  ),
  'littleoffice.blessings': littleOfficeRule('Petit Office : absolution et bénédictions propres ({file}).', [
    { file: 'sm', lines: 'l. 567-574' },
  ]),
  'littleoffice.vespers-chapter': littleOfficeRule(
    'Petit Office : le capitule des Vêpres n’est pas celui de Laudes.',
    [{ file: 'web/cgi-bin/horas/specials/capitulis.pl', lines: 'l. 13' }],
  ),
  'littleoffice.without-preces': littleOfficeRule('Petit Office : jamais de preces.', [
    { file: 'web/cgi-bin/horas/specials/preces.pl', lines: 'l. 15-16' },
  ]),
  'littleoffice.christmas-vespers-prayer': littleOfficeRule(
    'Petit Office de Noël, à Vêpres : l’oraison change avec les Vêpres de l’office du jour, premières ou secondes.',
    [{ file: 'or', lines: 'l. 34, 74-86' }],
    ['littleOfficeChristmasVespersPrayer'],
  ),
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
