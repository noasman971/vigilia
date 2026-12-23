// Formulaires de la messe, d'après Divinum Officium : missa/missa.pl (`setmissanumber`, l. 474-499) ;
// horas/horascommon.pl (`precedence`, l. 1755-1781, 1852-1877, 1988 ; `extract_common`, l. 1596-1610)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Formulaire de chaque messe d'un jour (lot P12 ; ADR 0008, section 3.4 ; `docs/messe.md`, « Plusieurs
 * messes » et « Formulaire ») : nombre de messes, fichier `…m<n>`, règle, commun et règle du commun,
 * messe des défunts. Ce que lisent le Gloria, le Credo, la préface, le canon et le renvoi.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { readOfficeString } from '../calendar/office-string.ts';
import type { DayInDomain } from '../compute-day.ts';
import { findFileHeaders } from '../data/office-header.ts';
import { readPerlNumber, type RankLine } from '../data/rank-line.ts';
import { matchesRule, parseRuleLines, type RuleLines } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { OccurrenceInput } from '../precedence/occurrence-state.ts';

/** Formulaire d'une messe, après la préséance relancée pour elle. */
export type MassFormulary = {
  /** Numéro de la messe (`$missanumber`). */
  readonly massNumber: number;
  /** Contexte de lecture : jour, semaine, conditions de la messe n, carnet de la messe. */
  readonly input: OccurrenceInput;
  /** Formulaire (`$winner`) : le gagnant, ou `…m<n>` s'il existe ; `null` sans gagnant. */
  readonly file: FileId | null;
  /** Ligne de rang du formulaire (`$winner{Rank}`). */
  readonly rankLine: RankLine | null;
  /** Nombre du jour (`$rank`, celui de l'occurrence). */
  readonly dayRank: number;
  /** Règle (`$rule`). */
  readonly rule: RuleLines;
  /** Commun (`$commune`, sans « .txt »), ou `null`. */
  readonly commune: FileId | null;
  /** Règle du commun (`$communerule`), lue si le rang dit « ;;ex ». */
  readonly communeRule: RuleLines;
  /** Messe des défunts (`$votive` = `Defunct`, l. 1988). */
  readonly isRequiem: boolean;
  /** Mémoires du jour (`@commemoentries`). */
  readonly commemorations: readonly FileId[];
  /** Office de la Vierge le samedi (commun `C10`). */
  readonly isSaturdayOffice: boolean;
};

/** Règle vide. */
const EMPTY_RULE = parseRuleLines(null);

/**
 * Messes d'un jour (`setmissanumber`) : `multiple3` donne « 1 », « 2 », « 3 » ; « celebranda aut A aut
 * B » donne « A », « B ». Vide : une seule messe. Lu sur la règle de la messe 1. Propre aux données de
 * DO : aucun numéro du Code relu pour le nombre de messes.
 * @param rule Règle du formulaire de la messe 1.
 */
export function listMassChoices(rule: RuleLines): readonly string[] {
  const match = /(multiple|celebranda aut\s+)(.*)/.exec(rule.text);
  if (match === null) return [];
  const object = match[2]!;
  if (/[0-9]/.test(object)) {
    const count = Math.floor(readPerlNumber(object));
    return Array.from({ length: Math.max(0, count) }, (_, index) => String(index + 1));
  }
  const names = object.split(/\baut\s+/i).map((name) => name.replace(/\s+$/, ''));
  while (names.length > 0 && names[names.length - 1] === '') names.pop();
  return names;
}

/**
 * Formulaire de la messe n : `…m<n>` s'il existe dans `missa` (`hc` l. 1757-1760), sinon le gagnant.
 * @param winner Gagnant du jour.
 * @param massNumber Numéro de la messe.
 * @param data Instantané du calendrier.
 */
export function findMassFormularyFile(
  winner: FileId | null,
  massNumber: number,
  data: CalendarData,
): FileId | null {
  if (winner === null) return null;
  const variant = `${winner}m${massNumber}`;
  return findFileHeaders(data, 'missa', variant) === undefined ? winner : variant;
}

/**
 * Commun d'un nom de `extract_common`, avec le suffixe pascal `p` (l. 1602-1609) : en temps pascal, un
 * vrai commun `C<n>` prend `p` si `Commune/C<n>p` existe (dans l'office pour `C\d(?![3-9])`).
 */
function resolveCommuneFile(name: string, input: OccurrenceInput): FileId {
  const isGenuine =
    /^(?:[a-z\s]*\/)?C[0-9]+[a-z]*-*[123]*$/i.test(name) && !/^(?:Sancti|Tempora)\//.test(name);
  if (!isGenuine) return name;
  if (!/Pasc/.test(input.week)) return `Commune/${name}`;
  const domain = /C\d(?![3-9])[a-z]?/.test(name) ? 'horas' : 'missa';
  const hasPaschal = findFileHeaders(input.data, domain, `Commune/${name}p`) !== undefined;
  return `Commune/${name}${hasPaschal ? 'p' : ''}`;
}

/**
 * Commun de la messe (`$commune`) : celui du gagnant de l'occurrence ; aux féries qui suivent le
 * Ier dimanche après l'Épiphanie, avant le 13 janvier, `Tempora/Epi1-0a` (l. 1766-1777 ; VAR n. 23).
 */
function findMassCommune(day: DayInDomain, file: FileId | null, input: OccurrenceInput): FileId | null {
  const day01 = /01-([0-9]+)/.exec(file ?? '');
  const isEpiphanyWeek = /Epi1/i.test(input.week) && day01 !== null && Number(day01[1]) < 13;
  if (isEpiphanyWeek && input.dayOfWeek !== 0) {
    recordStep(input.decisions.recorder, 'precedence.epiphany-week-commune', { file: file ?? '' });
    return 'Tempora/Epi1-0a';
  }
  const reference = day.precedence.commune;
  return reference === null ? null : resolveCommuneFile(reference.name, input);
}

/**
 * Rang et règle du formulaire. Messe 1 du gagnant même : ceux de la préséance (office du samedi compris,
 * l. 1866-1870). Sinon : `officestring` du formulaire, avec les conditions de la messe n (un office du
 * samedi n'a qu'une messe et pas de formulaire `…m<n>`).
 */
function readFormularyHeaders(
  day: DayInDomain,
  file: FileId | null,
  input: OccurrenceInput,
  massNumber: number,
): { rankLine: RankLine | null; rule: RuleLines } {
  const { precedence } = day;
  if (file === null || (massNumber === 1 && file === precedence.winnerFile) || precedence.isSaturdayOffice) {
    return { rankLine: precedence.rankLine, rule: precedence.rule };
  }
  const office = readOfficeString(file, input);
  return { rankLine: office?.rank ?? null, rule: office?.rule ?? EMPTY_RULE };
}

/**
 * Formulaire de la messe n (propre à DO).
 * @param day Jour calculé dans le domaine de la messe.
 * @param massNumber Numéro de la messe.
 * @param input Contexte de lecture de la messe n (`createMassInput`).
 */
export function readMassFormulary(
  day: DayInDomain,
  massNumber: number,
  input: OccurrenceInput,
): MassFormulary {
  const file = findMassFormularyFile(day.precedence.winnerFile, massNumber, input.data);
  if (file !== null && file !== day.precedence.winnerFile) {
    recordStep(input.decisions.recorder, 'precedence.mass-variants', { mass: massNumber, file });
  }
  const { rankLine, rule } = readFormularyHeaders(day, file, input, massNumber);
  const commune = findMassCommune(day, file, input);
  const hasCommuneRule = commune !== null && /;;ex\s/.test(rankLine?.line ?? '');
  const communeRule = hasCommuneRule ? (readOfficeString(commune, input)?.rule ?? EMPTY_RULE) : EMPTY_RULE;
  return {
    massNumber,
    input,
    file,
    rankLine,
    dayRank: day.precedence.rank,
    rule,
    commune,
    communeRule,
    isRequiem: /Defunctorum/.test(rankLine?.line ?? ''),
    commemorations: day.precedence.commemorations,
    isSaturdayOffice: day.precedence.isSaturdayOffice,
  };
}

/**
 * Vrai si la règle dit « Full text » : l'Ordo ne montre que la section [Prelude] du formulaire
 * (`ordo.pl` l. 35-39 ; vendredi et samedi saints ; texte : `added-parts.ts`).
 * @param formulary Formulaire de la messe.
 */
export function isFullTextMass(formulary: MassFormulary): boolean {
  return matchesRule(formulary.rule, /Full text/i);
}
