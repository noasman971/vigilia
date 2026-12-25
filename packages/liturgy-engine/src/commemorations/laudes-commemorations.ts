// Mémoires de Laudes, d'après orationes.pl de Divinum Officium (`oratio`, l. 248-601) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoires de Laudes (lot P11 ; ADR 0008, section 6.2 ; `docs/calendrier.md`, « Commémoraisons (lot
 * P11) ») : mémoires incluses dans le gagnant, puis chaque fichier de la liste de la préséance (et ses
 * mémoires incluses, sa vigile), clés de DO, ordre et limite de 1960. Règles : CR n. 106-114 (à
 * vérifier).
 *
 * Deux entrées, un seul calcul : le jour du calendrier (`computeLaudesCommemorations`, phase 2) et l'heure
 * (`listLaudesCommemorations`, lot L7), qui rend en plus la source de chaque mémoire. Vêpres :
 * `vespers-commemorations.ts`.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { readOfficeString } from '../calendar/office-string.ts';
import type { DayInDomain } from '../compute-day.ts';
import { readHeaderSection } from '../data/office-header.ts';
import { matchesRule, parseRuleLines, type RuleLines } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { HourCommemoration } from '../office/office-types.ts';
import { createOccurrenceInput } from '../precedence/occurrence-state.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { identifyCommemoratedOffice, identifyVigil, type Commemoration } from './commemoration.ts';
import {
  computeOfficeKey,
  createInsertion,
  describeCommemorationIds,
  insertCommemoration,
  insertEmbeddedPieces,
  selectInsertedCommemorations,
  type Insertion,
} from './commemoration-insertion.ts';
import {
  hasSectionName,
  isOfficeCommemorationComposed,
  isVigilCommemorationComposed,
  type CommemorationDay,
} from './commemoration-sources.ts';

/** Laudes d'un office : son jour après la préséance, et la liste des mémoires qu'elle laisse. */
export type LaudesOffice = {
  readonly day: CommemorationDay;
  /** `@commemoentries`, dans l'ordre. */
  readonly memories: readonly FileId[];
  /** Temporal que l'occurrence a mis en tête (mémoire « du temps » de DO), ou `null`. */
  readonly temporal: FileId | null;
};

/**
 * Section `[Commemoratio 2]`, sinon `[Commemoratio]`, du fichier : gagnant (l. 276-284), fichier de la
 * liste (l. 513-521). La substitution de l'octave aux Vêpres (`$octvespera`, l. 286-297, 523-533)
 * n'a pas d'effet : DO ne pose cette variable que pour d'autres rubriques.
 */
function readEmbeddedSection(file: FileId, day: CommemorationDay): string | null {
  const { data, domain, conditions } = day.input;
  for (const section of ['Commemoratio 2', 'Commemoratio']) {
    const text = readHeaderSection(data, { domain, file, section }, conditions);
    if (text !== null) return text;
  }
  return null;
}

/** Pièces incluses d'un fichier, à Laudes. */
function insertEmbedded(
  file: FileId,
  ruleLines: RuleLines,
  day: CommemorationDay,
  insertion: Insertion,
): void {
  const text = readEmbeddedSection(file, day) ?? '';
  insertEmbeddedPieces({ file, text, side: 2, ruleLines }, day, insertion);
}

/**
 * Mémoires incluses dans le gagnant, sauf Ire classe hors `Pasc0`, `Pasc7`, `Pent01`, et `nocomm1960`
 * du gagnant (l. 270-274).
 */
function insertWinnerEmbedded(day: CommemorationDay, insertion: Insertion): void {
  if (day.winnerFile === null) return;
  if (day.rank >= 6 && !/Pasc[07]|Pent01/.test(day.input.week)) return;
  if (matchesRule(day.rule, /nocomm1960/i)) return;
  insertEmbedded(day.winnerFile, day.rule, day, insertion);
}

/**
 * Un fichier de la liste, ses mémoires incluses et sa vigile (l. 473-588). Mémoires incluses refusées
 * sous la Ire classe hors `Pasc0` et `Pasc7`, sous « no commemoratio » du jour, sous `nocomm1960` du
 * fichier (l. 509-511) ; vigile le jour de semaine seulement (l. 579-587).
 */
function insertCommemoratedOffice(file: FileId, day: CommemorationDay, insertion: Insertion): void {
  const isComposed = isOfficeCommemorationComposed(file, day);
  if (!isComposed && !isVigilCommemorationComposed(file, day)) return;
  const ruleLines = readOfficeString(file, day.input)?.rule ?? parseRuleLines(null);
  insertion.index += 1;
  const key = computeOfficeKey(file, day, insertion.index);
  insertCommemoration(
    insertion,
    isComposed
      ? { id: identifyCommemoratedOffice(file), file, origin: 'commemorated-office', key }
      : { id: identifyVigil(file), file, origin: 'vigil', key },
    { origin: isComposed ? 'day' : 'vigil', side: 2, ruleLines },
  );
  const isEmbeddedRefused =
    (day.rank >= 6 && !/Pasc[07]/.test(day.input.week)) ||
    matchesRule(day.rule, /no commemoratio/i) ||
    matchesRule(ruleLines, /nocomm1960/i);
  if (!isEmbeddedRefused) insertEmbedded(file, ruleLines, day, insertion);
  if (day.input.dayOfWeek === 0 || !hasSectionName(day.input, file, 'Oratio Vigilia')) return;
  if (!isVigilCommemorationComposed(file, day)) return;
  insertion.index += 1;
  insertCommemoration(
    insertion,
    { id: identifyVigil(file), file, origin: 'vigil', key: String(insertion.index + 8500) },
    { origin: 'vigil', side: 2, ruleLines },
  );
}

/** Jour de l'office tel que le voit `oratio` (après la préséance). */
function describeLaudesDay(
  day: DayInDomain,
  data: CalendarData,
  decisions: DecisionContext,
): CommemorationDay {
  const { precedence, occurrence } = day;
  const winning = occurrence.winning.rank;
  return {
    input: createOccurrenceInput(day.candidates, data, decisions),
    winnerFile: precedence.winnerFile,
    winnerRank: precedence.rankLine,
    rank: precedence.rank,
    rule: precedence.rule,
    isFeriaDayName: /Feria/i.test(`${winning?.title ?? ''} ${winning?.oldRank ?? ''}`),
  };
}

/**
 * Mémoires de Laudes, dans l'ordre où elles sont dites, avec la source de chacune.
 * @param office Office de Laudes, après la préséance.
 * @param decisions Réglages et carnet (les mêmes que ceux du jour).
 */
export function listLaudesCommemorations(
  office: LaudesOffice,
  decisions: DecisionContext,
): HourCommemoration[] {
  const { day, memories, temporal } = office;
  if (matchesRule(day.rule, /omit .*? commemoratio/i) || day.rank >= 7) return [];
  const insertion = createInsertion();
  insertWinnerEmbedded(day, insertion);
  for (const file of memories) insertCommemoratedOffice(file, day, insertion);
  const said = selectInsertedCommemorations(insertion, { day, temporal, decisions });
  if (said.length > 0) {
    recordStep(decisions.recorder, 'commemorations.lauds-list', { list: describeCommemorationIds(said) });
  }
  return said;
}

/** Origine d'une mémoire de Laudes dans le code de DO. */
function toCommemoration({ id, file, origin, key }: HourCommemoration): Commemoration {
  const isNamed = origin === 'embedded' || origin === 'vigil';
  return { id, file, origin: isNamed ? origin : 'commemorated-office', key };
}

/**
 * Mémoires de Laudes d'un jour, dans l'ordre où elles sont dites.
 * @param day Jour calculé dans le domaine de l'office (`computeDayInDomain`, `horas`).
 * @param data Instantané du calendrier.
 * @param decisions Réglages et carnet (les mêmes que ceux du jour).
 */
export function computeLaudesCommemorations(
  day: DayInDomain,
  data: CalendarData,
  decisions: DecisionContext,
): Commemoration[] {
  const office = {
    day: describeLaudesDay(day, data, decisions),
    memories: day.precedence.commemorations,
    temporal: day.precedence.temporalCommemoration,
  };
  return listLaudesCommemorations(office, decisions).map(toCommemoration);
}
