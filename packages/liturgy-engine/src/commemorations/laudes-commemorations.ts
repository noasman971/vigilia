// Mémoires de Laudes, d'après orationes.pl de Divinum Officium (`oratio`, l. 248-601) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoires de Laudes (lot P11 ; ADR 0008, section 6.2 ; `docs/calendrier.md`, « Commémoraisons (lot
 * P11) ») : mémoires incluses dans le gagnant, puis chaque fichier de la liste de la préséance (et ses
 * mémoires incluses, sa vigile), clés de DO, ordre et limite de 1960. Règles : CR n. 106-114 (à
 * vérifier).
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { readOfficeString } from '../calendar/office-string.ts';
import type { DayInDomain } from '../compute-day.ts';
import { readHeaderSection } from '../data/office-header.ts';
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { createOccurrenceInput } from '../precedence/occurrence-state.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import {
  formatPerlNumber,
  identifyCommemoratedOffice,
  identifyEmbeddedCommemoration,
  identifyVigil,
  isOutsideChristmasOctave,
  type Commemoration,
} from './commemoration.ts';
import { createCommemorationCandidate } from './commemoration-candidate.ts';
import { selectCommemorations, type CommemorationCandidate } from './commemoration-order.ts';
import {
  hasSectionName,
  isOfficeCommemorationComposed,
  isVigilCommemorationComposed,
  type CommemorationDay,
} from './commemoration-sources.ts';
import {
  computePieceKey,
  expandCommemorationTitles,
  isPieceOmitted,
  splitCommemorationPieces,
} from './embedded-commemorations.ts';

/** Mémoires en cours d'insertion : clé → mémoire (une clé reprise remplace la précédente, comme `%cc`). */
type Insertion = { index: number; readonly byKey: Map<string, Commemoration> };

function insert(insertion: Insertion, commemoration: Commemoration): void {
  insertion.byKey.set(commemoration.key ?? '', commemoration);
}

/**
 * Section `[Commemoratio 2]`, sinon `[Commemoratio]`, du fichier : gagnant (l. 276-284), fichier de la
 * liste (l. 513-521). La substitution de l'octave aux Vêpres (`$octvespera`, l. 286-297, 523-533)
 * n'est pas portée (Laudes seulement).
 */
function readEmbeddedSection(file: FileId, day: CommemorationDay): string | null {
  const { data, domain, conditions } = day.input;
  for (const section of ['Commemoratio 2', 'Commemoratio']) {
    const text = readHeaderSection(data, { domain, file, section }, conditions);
    if (text !== null) return text;
  }
  return null;
}

/** Pièces incluses d'un fichier, gardées, avec leur clé (l. 299-338, 535-576). */
function insertEmbedded(file: FileId, day: CommemorationDay, insertion: Insertion): void {
  const text = readEmbeddedSection(file, day);
  if (text === null || text === '') return;
  const pieces = splitCommemorationPieces(expandCommemorationTitles(text, day.input));
  for (const piece of pieces) {
    if (isPieceOmitted(piece, { date: day.input.date, file })) continue;
    insertion.index += 1;
    const key = computePieceKey(piece.startsWith('!') ? piece : `!${piece}`, insertion.index);
    const id = identifyEmbeddedCommemoration(file);
    insert(insertion, { id, file, origin: 'embedded', key: formatPerlNumber(key) });
  }
}

/**
 * Mémoires incluses dans le gagnant, sauf Ire classe hors `Pasc0`, `Pasc7`, `Pent01`, et `nocomm1960`
 * du gagnant (l. 270-274).
 */
function insertWinnerEmbedded(day: CommemorationDay, insertion: Insertion): void {
  if (day.winnerFile === null) return;
  if (day.rank >= 6 && !/Pasc[07]|Pent01/.test(day.input.week)) return;
  if (matchesRule(day.rule, /nocomm1960/i)) return;
  insertEmbedded(day.winnerFile, day, insertion);
}

/** Clé d'un fichier commémoré (l. 483-501) : 10000 − 1000 × rang + indice (7000 : dimanche, `01-05`). */
function computeOfficeKey(file: FileId, day: CommemorationDay, index: number): string {
  const rank = readOfficeString(file, day.input)?.rank;
  const isSunday = /Dominic[aæ]|Dominica/i.test(rank?.title ?? '') || /01-05$/.test(file);
  return formatPerlNumber(10000 - (isSunday ? 7000 : (rank?.rank ?? 0) * 1000) + index);
}

/**
 * Un fichier de la liste, ses mémoires incluses et sa vigile (l. 473-588). Mémoires incluses refusées
 * sous la Ire classe hors `Pasc0` et `Pasc7`, sous « no commemoratio » du jour, sous `nocomm1960` du
 * fichier (l. 509-511) ; vigile le jour de semaine seulement (l. 579-587).
 */
function insertCommemoratedOffice(file: FileId, day: CommemorationDay, insertion: Insertion): void {
  const isComposed = isOfficeCommemorationComposed(file, day);
  if (!isComposed && !isVigilCommemorationComposed(file, day)) return;
  insertion.index += 1;
  const key = computeOfficeKey(file, day, insertion.index);
  const id = isComposed ? identifyCommemoratedOffice(file) : identifyVigil(file);
  insert(insertion, { id, file, origin: isComposed ? 'commemorated-office' : 'vigil', key });
  const rule = readOfficeString(file, day.input)?.rule;
  const isEmbeddedRefused =
    (day.rank >= 6 && !/Pasc[07]/.test(day.input.week)) ||
    matchesRule(day.rule, /no commemoratio/i) ||
    (rule !== undefined && matchesRule(rule, /nocomm1960/i));
  if (!isEmbeddedRefused) insertEmbedded(file, day, insertion);
  if (day.input.dayOfWeek === 0 || !hasSectionName(day.input, file, 'Oratio Vigilia')) return;
  if (!isVigilCommemorationComposed(file, day)) return;
  insertion.index += 1;
  insert(insertion, { id: identifyVigil(file), file, origin: 'vigil', key: String(insertion.index + 8500) });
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

/** Candidates de Laudes, dans l'ordre d'insertion. */
function listLaudesCandidates(day: DayInDomain, laudes: CommemorationDay): CommemorationCandidate[] {
  const insertion: Insertion = { index: 0, byKey: new Map() };
  insertWinnerEmbedded(laudes, insertion);
  for (const file of day.precedence.commemorations) insertCommemoratedOffice(file, laudes, insertion);
  const temporal = day.precedence.temporalCommemoration;
  return [...insertion.byKey.values()].map((item) =>
    createCommemorationCandidate(item, temporal, laudes.input),
  );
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
  const laudes = describeLaudesDay(day, data, decisions);
  if (matchesRule(laudes.rule, /omit .*? commemoratio/i) || laudes.rank >= 7) return [];
  const candidates = listLaudesCandidates(day, laudes);
  const winnerValue = laudes.winnerRank?.rank ?? 0;
  const isLimited = winnerValue >= 5 || (laudes.isFeriaDayName && winnerValue >= 4);
  const selection = {
    domain: 'horas' as const,
    isLimitedToOne: isLimited,
    isInChristmasOctave: !isOutsideChristmasOctave(laudes.input.date),
    isLowerClass: !isLimited,
    decisions,
  };
  const said = selectCommemorations(candidates, selection);
  if (said.length > 0)
    recordStep(decisions.recorder, 'commemorations.lauds-list', { list: describeIds(said) });
  return said;
}

/** Identifiants joints, pour l'explication. */
function describeIds(commemorations: readonly Commemoration[]): string {
  return commemorations.map((item) => item.id).join(', ');
}
