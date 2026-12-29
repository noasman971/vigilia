// En-têtes d'un office, d'après SetupString.pl de Divinum Officium (`officestring`) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * En-têtes d'un office tels que les lit `occurrence` (ADR 0008, section 5.3 ; `docs/calendrier.md`,
 * « `officestring` »). `setupstring` lit le fichier ; `officestring` (`SS` l. 860-917, relu le
 * 10 décembre 2026) y ajoute, pour le temporal :
 *
 * - les féries des IIIe et IVe semaines de l'Avent après le 16 décembre passent de 2.1 à 4.9 (l. 877-879 ;
 *   CR n. 24a : féries de IIe classe du 17 au 23 décembre). Le test vaut aussi le 24 en semaine, vigile
 *   de Noël (n. 30a) : l'explication le note par une règle propre à DO ;
 * - les jours `Pent…` et `Epi…` d'août à novembre (sauf `Pent01` à `Pent05`) : titre suivi de la
 *   semaine et du mois (« III. Septembris », l. 896-909), puis sections de `Tempora/<mois><semaine>-<jour>`
 *   versées par-dessus (l. 910-915) ; seuls `093-3`, `093-5`, `093-6` (Quatre-Temps de septembre) y
 *   ont des en-têtes.
 *
 * Ces effets valent aussi pour les commémoraisons lues par `officestring` (lot P11).
 */
import type { CalendarData, FileId, TextDomain } from '@vigilia/content-schema';
import type { ConditionContext } from '../conditions.ts';
import type { CivilDate } from '../dates/civil-date.ts';
import { computeMonthWeek, type MonthWeekReading } from '../dates/month-week.ts';
import { normalizeFileId } from '../data/domain-fallback.ts';
import {
  findHeaderReadingDomain,
  readHeaderSection,
  readRankLine,
  selectVariant,
} from '../data/office-header.ts';
import { appendToRankTitle, parseRankLine, replaceRankNumber, type RankLine } from '../data/rank-line.ts';
import { parseRuleLines, type RuleLines } from '../data/rule-lines.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { confirmWithTrace } from './calendar-decisions.ts';

/** En-têtes d'un office, après `setupstring` et, pour le temporal, `officestring`. */
export type OfficeHeaders = {
  /** Fichier lu, sans « dossier/../ » (`Commune/Propaganda`). */
  readonly file: FileId;
  /** Domaine où ses sections sont lues (la messe lit un fichier absent de `missa` dans `horas`). */
  readonly readingDomain: TextDomain;
  /** [Rank], titre pris dans [Officium] ; `null` si le fichier n'en a pas ce jour-là. */
  readonly rank: RankLine | null;
  /** [Rule] après conditions. */
  readonly rule: RuleLines;
  /** Semaine du mois dont les sections ont été versées (`093-3`), ou `null`. */
  readonly monthWeek: string | null;
  /** Trace de `septemberEmberDays` si la semaine versée est celle des Quatre-Temps, sinon `null`. */
  readonly monthWeekDecision: AppliedDecision | null;
  /** Vrai si le rang d'une férie de l'Avent a été porté à 4.9. */
  readonly isAdventFeriaRaised: boolean;
};

/**
 * Moment d'où l'office d'un jour est vu (phase 5, lot L6 ; `docs/office.md`, section 3.2). Absent : Laudes à
 * l'office, ou la messe. DO appelle la même fonction (`occurrence`) à toute heure, avec `$hora` et `$tomorrow`.
 *
 * - `day-hour` : Matines et petites heures. Une mémoire « à Laudes seulement » n'y est pas retenue.
 * - `second-vespers` : l'office du jour, vu à ses IIes Vêpres.
 * - `eve` : l'office du **lendemain**, vu de la veille pour ses Ires Vêpres. `date` est alors le lendemain, et
 *   `civilDate` la veille, où l'on est : DO garde la date de la veille dans une dizaine de tests.
 */
export type OfficeMoment =
  | { readonly kind: 'day-hour' }
  | { readonly kind: 'second-vespers' }
  | { readonly kind: 'eve'; readonly civilDate: CivilDate };

/** Ce que lit `officestring`. */
export type OfficeStringInput = {
  readonly data: CalendarData;
  readonly domain: TextDomain;
  /** Jour de l'office. */
  readonly date: CivilDate;
  readonly conditions: ConditionContext;
  readonly decisions: DecisionContext;
  /** Moment ; absent : Laudes, ou la messe. */
  readonly moment?: OfficeMoment | undefined;
  /** Semaines omises en octobre et en novembre (heures de l'office, lot L7) ; absent : lecture de DO. */
  readonly monthWeekReading?: MonthWeekReading | undefined;
};

/**
 * Jour où l'on est (`$day`, `$month` de DO) : la veille si l'office est celui du lendemain, sinon son jour.
 * @param input Jour de l'office et moment.
 */
export function readCivilDate(input: Pick<OfficeStringInput, 'date' | 'moment'>): CivilDate {
  return input.moment?.kind === 'eve' ? input.moment.civilDate : input.date;
}

/**
 * Semaine du mois de `officestring` (`monthday`, rubriques de 1960, jour même), en un seul endroit
 * pour l'office et la messe (titre ; lot P13). Pour les heures de l'office, la décision
 * `monthWeeksOctoberNovember` choisit la lecture (`concurrence/month-week-decisions.ts`, lot L7). Le calendrier et
 * la messe gardent celle de DO.
 * @param date Jour.
 * @param reading Lecture des semaines omises.
 */
export function computeOfficeMonthWeek(date: CivilDate, reading: MonthWeekReading = 'do'): string | null {
  return computeMonthWeek(date, reading);
}

/**
 * En-têtes d'un fichier, comme `setupstring` (sans les effets d'`officestring`) ; `null` si le
 * fichier n'existe ni dans le domaine ni, pour la messe, dans l'office.
 * @param data Instantané.
 * @param domain Domaine du lecteur.
 * @param file Fichier, éventuellement avec « dossier/../ ».
 * @param conditions Contexte des conditions.
 */
export function readOfficeHeaders(
  data: CalendarData,
  domain: TextDomain,
  file: FileId,
  conditions: ConditionContext,
): OfficeHeaders | null {
  const normalized = normalizeFileId(file);
  const readingDomain = findHeaderReadingDomain(data, domain, normalized);
  if (readingDomain === null) return null;
  const rankLine = readRankLine(data, domain, normalized, conditions);
  const rule = readHeaderSection(data, { domain, file: normalized, section: 'Rule' }, conditions);
  return {
    file: normalized,
    readingDomain,
    rank: rankLine === null ? null : parseRankLine(rankLine),
    rule: parseRuleLines(rule),
    monthWeek: null,
    monthWeekDecision: null,
    isAdventFeriaRaised: false,
  };
}

/**
 * Fichiers à semaine du mois (`SS` l. 872-873) : `Pent…` et `Epi…` du temporal, sauf `Pent01` à `Pent05`.
 * Partagé avec la lecture des textes (lot P13).
 * @param file Fichier, normalisé.
 */
export function usesMonthWeek(file: FileId): boolean {
  return /^Tempora[^/]*\/(?:Pent|Epi)/.test(file) && !/^Tempora[^/]*\/Pent0[1-5]/.test(file);
}

/** Férie de l'Avent après le 16 décembre, 24 compris : 2.1 devient 4.9 (`SS` l. 877-879). */
function raiseAdventFeria(headers: OfficeHeaders, date: CivilDate): OfficeHeaders {
  const { rank } = headers;
  if (rank === null || date.day <= 16 || !/Feria.*?(III|IV) Adv/i.test(rank.line)) return headers;
  const raised = replaceRankNumber(rank, '2.1', '4.9');
  return raised === rank ? headers : { ...headers, rank: raised, isAdventFeriaRaised: true };
}

/**
 * Ligne d'une section de `Psalterium/Comment` (variante des rubriques de 1960), ou chaîne vide.
 * @param data Instantané (sections de `Psalterium/Comment`).
 * @param section Section (`Hebdomadae`, `Festa`, `classis`…).
 * @param index Numéro de la ligne, à partir de 0.
 */
export function readCommentLine(data: CalendarData, section: string, index: number): string {
  const variant = selectVariant(data.commentSections.get(section) ?? [], {});
  return variant?.text.split('\n')[index] ?? '';
}

/**
 * Suffixe du titre : « <semaine> <mois> » (`SS` l. 896-909 : `[Hebdomadae]` et `[Menses]` de
 * `Psalterium/Comment`), avec l'espace de tête. Partagé avec le titre de la messe (lot P13).
 * @param data Instantané (sections de `Psalterium/Comment`).
 * @param monthWeek Semaine du mois (`093-3`).
 */
export function describeMonthWeekTitle(data: CalendarData, monthWeek: string): string {
  const match = /^(\d\d)(\d)-\d$/.exec(monthWeek);
  const month = match === null ? 0 : Number(match[1]);
  const week = match === null ? 0 : Number(match[2]);
  const weekName = week === 0 ? '0' : readCommentLine(data, 'Hebdomadae', week - 1);
  const monthName = month === 0 ? '0' : readCommentLine(data, 'Menses', month - 8);
  return ` ${weekName} ${monthName}`;
}

/** Quatre-Temps de septembre : semaine `093` (décision `septemberEmberDays`). */
const SEPTEMBER_EMBER_DAY_PATTERN = /^093-[356]$/;

/** Sections d'en-tête de `Tempora/<semaine du mois>` versées par-dessus (`SS` l. 910-915). */
function overlayMonthWeek(base: OfficeHeaders, monthWeek: string, input: OfficeStringInput): OfficeHeaders {
  const { data, conditions } = input;
  const file = `Tempora/${monthWeek}`;
  const titled =
    base.rank === null ? null : appendToRankTitle(base.rank, describeMonthWeekTitle(data, monthWeek));
  if (findHeaderReadingDomain(data, input.domain, file) === null) return { ...base, rank: titled, monthWeek };
  const rankLine = readRankLine(data, input.domain, file, conditions);
  const rule = readHeaderSection(data, { domain: input.domain, file, section: 'Rule' }, conditions);
  const decision = SEPTEMBER_EMBER_DAY_PATTERN.test(monthWeek)
    ? confirmWithTrace('septemberEmberDays', monthWeek, input.decisions, (value) => `semaine ${value}`)
        .decision
    : null;
  return {
    ...base,
    rank: rankLine === null ? titled : parseRankLine(rankLine),
    rule: rule === null ? base.rule : parseRuleLines(rule),
    monthWeek,
    monthWeekDecision: decision,
  };
}

/**
 * En-têtes d'un office comme `officestring` les rend (`SS` l. 860-917). `null` si le fichier n'existe pas.
 * L'office du lendemain (moment `eve`) lit la semaine du mois du lendemain (`$flag`), mais le jour de la veille
 * pour la férie de l'Avent (`$day`) : le 16 décembre au soir, celle du 17 vaut encore 2.1.
 * @param file Fichier.
 * @param input Instantané, domaine, jour, conditions, décisions.
 */
export function readOfficeString(file: FileId, input: OfficeStringInput): OfficeHeaders | null {
  const base = readOfficeHeaders(input.data, input.domain, file, input.conditions);
  if (base === null) return null;
  if (!usesMonthWeek(base.file)) return raiseAdventFeria(base, readCivilDate(input));
  const monthWeek = computeOfficeMonthWeek(input.date, input.monthWeekReading);
  return monthWeek === null ? base : overlayMonthWeek(base, monthWeek, input);
}
