// Mémoires que DO peut dire, d'après orationes.pl (`getcommemoratio`, l. 651-829 ; `vigilia_commemoratio`,
// l. 833-889) et missa/propers.pl (`getcommemoratio`, l. 511-565) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Une mémoire de la liste n'est dite que si DO en compose le texte (lot P11 ; `docs/calendrier.md`,
 * « Commémoraisons (lot P11) »). Le moteur ne lit ici que l'instantané du calendrier : la présence d'une
 * section se juge sur `sectionNames` (**supposé** : un nom présent peut n'avoir que des variantes sous
 * condition, ADR 0008, section 4.2) ; la comparaison avec DO le mesure sur 2020-2050.
 */
import type { FileId, TextDomain } from '@vigilia/content-schema';
import { readOfficeHeaders, readOfficeString, type OfficeHeaders } from '../calendar/office-string.ts';
import { findFileHeaders, findHeaderReadingDomain } from '../data/office-header.ts';
import type { RankLine } from '../data/rank-line.ts';
import { matchesRule, type RuleLines } from '../data/rule-lines.ts';
import type { OccurrenceInput } from '../precedence/occurrence-state.ts';

/** Oraison de la messe dont on compose les mémoires (`$type` de `oratio`). */
export type MassOration = 'Oratio' | 'Secreta' | 'Postcommunio';

/** Jour où se composent les mémoires : gagnant, nombre, règle (après la préséance). */
export type CommemorationDay = {
  readonly input: OccurrenceInput;
  /** Gagnant (`$winner`), avec le suffixe de la messe (`m2`) à la messe. */
  readonly winnerFile: FileId | null;
  /** Ligne de rang du gagnant (`$winner{Rank}`). */
  readonly winnerRank: RankLine | null;
  /** Nombre de l'occurrence (`$rank`). */
  readonly rank: number;
  /** Règle du jour (`$rule`). */
  readonly rule: RuleLines;
  /** Vrai si `$dayname[1]` (titre et rang ancien du gagnant de l'occurrence) contient « Feria ». */
  readonly isFeriaDayName: boolean;
};

/**
 * Vrai si le fichier a la section (nom présent dans `sectionNames`), lu dans le domaine de
 * `setupstring` pour ce lecteur.
 * @param input Instantané et domaine du lecteur.
 * @param file Fichier.
 * @param section Section.
 */
export function hasSectionName(input: OccurrenceInput, file: FileId, section: string): boolean {
  const domain: TextDomain | null = findHeaderReadingDomain(input.data, input.domain, file);
  if (domain === null) return false;
  return findFileHeaders(input.data, domain, file)?.sectionNames.includes(section) ?? false;
}

/**
 * Vrai si l'office a la section : son fichier ou, pour une férie à semaine du mois, le fichier
 * `Tempora/<semaine>` qu'`officestring` verse par-dessus (toutes ses sections, `SS` l. 911-915).
 * @param input Instantané et domaine du lecteur.
 * @param office En-têtes de l'office (`readOfficeString`).
 * @param file Fichier de l'office.
 * @param section Section.
 */
export function hasOfficeSection(
  input: OccurrenceInput,
  office: OfficeHeaders,
  file: FileId,
  section: string,
): boolean {
  if (office.monthWeek !== null && hasSectionName(input, `Tempora/${office.monthWeek}`, section)) return true;
  return hasSectionName(input, file, section);
}

/** Commun d'un rang (`(ex|vide)\s+(.*)`), ou `null`. */
function readCommuneName(rank: RankLine | null): string | null {
  const match = /(ex|vide)\s+(.*)\s*$/i.exec(rank?.commune ?? '');
  return match === null ? null : match[2]!.trim();
}

/**
 * Fichier du commun lu par `getcommemoratio` de l'office (l. 696-702 ; second niveau, sans `Comex=`,
 * l. 705-711), ou `null`.
 */
function findOfficeCommune(
  office: OfficeHeaders,
  day: CommemorationDay,
  isFirstLevel: boolean,
): FileId | null {
  let name = readCommuneName(office.rank);
  if (name === null) return null;
  const comex = isFirstLevel ? /Comex=(.*?);/i.exec(office.rule.text) : null;
  if (comex !== null && day.rank < 5) name = comex[1]!;
  if (/^C[1-3](?![v\d])/.test(name) && /Pasc/i.test(day.input.week)) name = name.replace(/p?$/, 'p');
  return /^C/.test(name) ? `Commune/${name}` : name;
}

/** Commun et commun de second niveau (l. 696-721), pour les sections cherchées. */
function listOfficeCommunes(office: OfficeHeaders, day: CommemorationDay): FileId[] {
  const first = findOfficeCommune(office, day, true);
  if (first === null) return [];
  const firstHeaders = readOfficeHeaders(day.input.data, day.input.domain, first, day.input.conditions);
  const second = firstHeaders === null ? null : findOfficeCommune(firstHeaders, day, false);
  return second === null ? [first] : [first, second];
}

/** Oraison du dimanche d'une férie (« Oratio Dominica », l. 730-737) : fichier du dimanche. */
function findSundayFile(file: FileId): FileId {
  return file.replace(/-[0-9]/, '-0').replace(/Epi1-0/, 'Epi1-0a');
}

/** Vrai si une oraison est trouvée (l. 727-750) : propre, du dimanche, `Oratio 2`, commun, pape. */
function hasOfficeOration(
  file: FileId,
  office: OfficeHeaders,
  communes: readonly FileId[],
  day: CommemorationDay,
) {
  const { input } = day;
  if (hasOfficeSection(input, office, file, 'Oratio')) return true;
  const sunday = findSundayFile(file);
  if (
    matchesRule(office.rule, /Oratio Dominica/i) &&
    ['OratioW', 'Oratio'].some((s) => hasSectionName(input, sunday, s))
  )
    return true;
  if (hasOfficeSection(input, office, file, 'Oratio 2')) return true;
  if (communes.some((commune) => hasSectionName(input, commune, 'Oratio'))) return true;
  return /OPapa(e)?([CMD])=(.*?);/i.test(office.rule.text);
}

/**
 * Vrai si une antienne est trouvée (l. 763-796) : propre, dimanche après l'Épiphanie, commun, 21 et 23
 * décembre.
 */
function hasOfficeAntiphon(
  file: FileId,
  office: OfficeHeaders,
  communes: readonly FileId[],
  day: CommemorationDay,
): boolean {
  const { input } = day;
  if (hasOfficeSection(input, office, file, 'Ant 2') || /Epi[2-6]-0/.test(file)) return true;
  if (communes.some((commune) => hasSectionName(input, commune, 'Ant 2'))) return true;
  const { month, day: dayOfMonth } = input.date;
  return /tempora/i.test(file) && month === 12 && (dayOfMonth === 21 || dayOfMonth === 23);
}

/** Vrai si la règle du jour refuse la mémoire (« no [mot] commemoratio », l. 661-666). */
function isRefusedByDayRule(rule: RuleLines, file: FileId): boolean {
  const match = /no\s+(\w+)?\s*commemoratio/i.exec(rule.text);
  return match !== null && (match[1] === undefined || new RegExp(match[1], 'i').test(`${file}.txt`));
}

/** Férie non privilégiée, ou jour dans une octave sous un saint de IIe classe (l. 678-694). */
function isMinorOfficeRefused(rank: RankLine | null, day: CommemorationDay): boolean {
  const value = rank?.rank ?? 0;
  if (!(value < 2.1 && value !== 1.15)) return false;
  if (/Feria/.test(rank?.oldRank ?? '')) return true;
  return (
    /Infra Octav/i.test(rank?.title ?? '') &&
    day.rank >= 5 &&
    /Sancti/i.test(day.winnerFile ?? '') &&
    !/in.*Octava.*Epiphaniæ/i.test(day.winnerRank?.line ?? '')
  );
}

/**
 * `getcommemoratio` de l'office à Laudes (`$ind` = 2) : vrai si DO compose la mémoire.
 * @param file Fichier de la liste.
 * @param day Jour (domaine `horas`).
 */
export function isOfficeCommemorationComposed(file: FileId, day: CommemorationDay): boolean {
  if (isRefusedByDayRule(day.rule, file)) return false;
  const office = readOfficeString(file, day.input);
  if (office === null || isMinorOfficeRefused(office.rank, day)) return false;
  const communes = listOfficeCommunes(office, day);
  return hasOfficeOration(file, office, communes, day) && hasOfficeAntiphon(file, office, communes, day);
}

/** Commun lu par `getcommemoratio` de la messe (l. 523-528), ou `null`. */
function findMassCommune(office: OfficeHeaders, day: CommemorationDay): FileId | null {
  let name = readCommuneName(office.rank);
  if (name === null) return null;
  if (/^C[0-9]+$/.test(name) && /Pasc/i.test(day.input.week)) name = `${name}p`;
  return /(?:[a-z\s]*\/)?C[0-9]+/.test(name) ? `Commune/${name}` : name;
}

/**
 * `getcommemoratio` de la messe (l. 519-559) : vrai si DO compose la mémoire pour cette oraison
 * (`$type` : section propre, du commun, du dimanche `<type>W` ou `<type>`, commun des souverains
 * pontifes, qui a les trois oraisons ; relecture de P13, second tour).
 * @param file Fichier de la liste.
 * @param day Jour (domaine `missa`).
 * @param oration Oraison (collecte par défaut).
 */
export function isMassCommemorationComposed(
  file: FileId,
  day: CommemorationDay,
  oration: MassOration = 'Oratio',
): boolean {
  if (matchesRule(day.rule, /no commemoratio/i)) return false;
  const { input } = day;
  const office = readOfficeString(file, input);
  if (office === null) return false;
  if (/Feria/.test(office.rank?.oldRank ?? '') && (office.rank?.rank ?? 0) < 2) return false;
  // Fichier normalisé : `Sancti/../Commune/Propaganda` se lit `Commune/Propaganda` (lot P13).
  if (hasOfficeSection(input, office, office.file, oration)) return true;
  const commune = findMassCommune(office, day);
  if (commune !== null && hasSectionName(input, commune, oration)) return true;
  const sunday = findSundayFile(file);
  if (
    matchesRule(office.rule, /Oratio Dominica/i) &&
    [`${oration}W`, oration].some((s) => hasSectionName(input, sunday, s))
  )
    return true;
  return /OPapa(e)?([CMD])=(.*?);/i.test(office.rule.text);
}

/** Vigiles que les rubriques de 1960 commémorent encore (`vigilia_commemoratio`, l. 840-842). */
const VIGIL_DATES_1960 = /^(08-14|06-23|06-28|08-09)$/;

/**
 * `vigilia_commemoratio` (l. 833-889) : vrai si DO compose la mémoire de la vigile.
 * @param file Fichier (sans dossier, il est cherché dans `Sancti`).
 * @param day Jour (domaine `horas`).
 */
export function isVigilCommemorationComposed(file: FileId, day: CommemorationDay): boolean {
  const { input } = day;
  const monthDay = `${String(input.date.month).padStart(2, '0')}-${String(input.date.day).padStart(2, '0')}`;
  if (!VIGIL_DATES_1960.test(monthDay)) return false;
  const name = /(Tempora|Sancti)/i.test(file) ? file : `Sancti/${file}`;
  const headers = readOfficeHeaders(input.data, input.domain, name, input.conditions);
  if (/Vigil/i.test(headers?.rank?.line ?? '')) {
    if (hasSectionName(input, name, 'Oratio')) return true;
    return (
      /(?:ex|vide) C1v/.test(headers?.rank?.line ?? '') && hasSectionName(input, 'Commune/C1v', 'Oratio')
    );
  }
  return hasSectionName(input, name, 'Oratio Vigilia');
}
