// Mémoires que les Vêpres peuvent garder, d'après horascommon.pl de Divinum Officium (`concurrence`, l. 1444-1581,
// rubriques de 1960) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Filtres des mémoires du soir (phase 5, lot L7 ; `docs/office.md`, section 3.2, étape 6). Après la concurrence, DO relit
 * chaque office empêché des deux jours, et n'en garde que ceux qui ont ces Vêpres :
 *
 * - du **jour** : pas une férie mineure, ni les Rogations, ni les Quatre-Temps de septembre ; pas un office sous le
 *   seuil de l'office dit, sauf férie privilégiée ; pas un office sans IIes Vêpres ;
 * - du **lendemain** : aux Ires Vêpres seulement, un dimanche qui a des Ires Vêpres. Tout autre office empêché du
 *   lendemain est écarté en 1960 (l. 1572).
 *
 * L'autre office de la concurrence n'est pas dans ces listes : sa mémoire ne passe pas par ces filtres.
 */
import type { FileId } from '@vigilia/content-schema';
import { readOfficeString } from '../calendar/office-string.ts';
import { matchesRule } from '../data/rule-lines.ts';
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { readSideTitle, type OccurrenceInput, type OccurrenceSide } from '../precedence/occurrence-state.ts';

/** Titres dont le seuil ne monte pas avec la classe du jour. */
export const SUNDAY_FERIA_OR_OCTAVE = /Dominica|feria|in.*octava/i;
/** Rangs des féries privilégiées et du dimanche, gardés sous tout seuil (l. 1297, 1500, 1535). */
export const PRIVILEGED_RANKS: readonly number[] = [1.15, 2.1, 2.99, 3.9];

/** Offices comparés, et leurs mémoires avant les filtres. */
export type EveningMemories = {
  /** `next` : Ires Vêpres du lendemain. `same-day` : IIes Vêpres du jour. */
  readonly said: 'next' | 'same-day';
  /** Rang de l'office dit (`$rank`), et son titre (`$cwrank[0]`, ou `$wrank[0]`). */
  readonly rank: number;
  readonly title: string;
  /** Temporal du jour (`@trank`), vide si le lendemain est un dimanche. */
  readonly temporal: OccurrenceSide;
  readonly dayMemories: readonly FileId[];
  readonly nextDayMemories: readonly FileId[];
  /** Lectures du jour civil, et du lendemain (`$flag` d'`officestring`). */
  readonly dayInput: OccurrenceInput;
  readonly nextInput: OccurrenceInput;
};

/** Mémoires gardées. */
export type FilteredMemories = Pick<EveningMemories, 'dayMemories' | 'nextDayMemories'>;

/** Seuil des mémoires du jour (l. 1475-1480, 1509-1514). */
function computeDayLimit({ said, rank, title }: EveningMemories): number {
  if (SUNDAY_FERIA_OR_OCTAVE.test(title)) return 2;
  if (rank >= 6) return 4.2;
  if (rank >= 5) return said === 'next' ? 2.99 : 2.1;
  return 2;
}

/** Quatre-Temps de septembre (l. 1485, 1521). */
const isSeptemberEmberDay = (temporal: OccurrenceSide): boolean =>
  /Quattuor.*Sept/i.test(readSideTitle(temporal));

/**
 * Quatre-Temps de septembre empêchés, un mercredi ou un vendredi : ont-ils leur mémoire aux Vêpres
 * (`septemberEmberUnderMatthew`) ? DO : non. Le samedi n'arrive pas ici : son office finit après None (CR n. 27), et la
 * concurrence a déjà vidé le temporal du jour (`prepareSameDay`).
 */
function isSeptemberEmberMemoryKept(file: FileId, { dayInput }: EveningMemories): boolean {
  const { decisions } = dayInput;
  const { value: isKept, decision } = decideWithTrace<'septemberEmberUnderMatthew', boolean>(
    'septemberEmberUnderMatthew',
    { do: () => false, 'laudes-and-vespers': () => true },
    decisions,
    (kept) => (kept ? 'mémoire à Laudes et aux Vêpres' : 'mémoire à Laudes seulement'),
  );
  const ruleId = isKept ? 'concurrence.september-ember-memory' : 'concurrence.september-ember-without-memory';
  recordStep(decisions.recorder, ruleId, { file }, decision);
  return isKept;
}

/**
 * Le temporal du jour n'a pas de Vêpres quand il est empêché (l. 1484-1487, 1519-1527) : férie mineure, vigile,
 * Rogations. Les Quatre-Temps de septembre sont à part (`isSeptemberEmberMemoryKept`). La clause de la veille d'un jour
 * octave (l. 1525) n'est pas portée : elle compare `$1` à `$2`, toujours vide, et ne joue jamais.
 */
function hasNoVespersWhenSuperseded({ said, temporal }: EveningMemories): boolean {
  if (temporal.value === 1.15 && said === 'next') return false;
  const isLow = temporal.value < 2 && temporal.value !== 1.15;
  return isLow || /Rogatio/i.test(readSideTitle(temporal));
}

/** Vrai si l'office empêché a ces Vêpres, et passe le seuil (l. 1488-1504, 1528-1545). */
function hasMemoryAtVespers(file: FileId, memories: EveningMemories): boolean {
  const office = readOfficeString(file, memories.dayInput);
  if (office === null || matchesRule(office.rule, /No secunda vespera/i)) return false;
  const rank = office.rank?.rank ?? 0;
  if (memories.said === 'next' && /De VII di|Die VII infra/i.test(office.rank?.title ?? '')) return false;
  return rank >= computeDayLimit(memories) || PRIVILEGED_RANKS.includes(rank);
}

/**
 * Vrai si une mémoire du jour est gardée (l. 1482-1504, 1516-1545). Un office écarté est noté une seule fois : les
 * Quatre-Temps de septembre par leur question, tout autre par la règle commune.
 */
function isDayMemoryKept(file: FileId, memories: EveningMemories): boolean {
  const isTemporal = /tempora/i.test(file);
  const isEmber = isTemporal && isSeptemberEmberDay(memories.temporal);
  if (isEmber && !isSeptemberEmberMemoryKept(file, memories)) return false;
  const isRefused = isTemporal && !isEmber && hasNoVespersWhenSuperseded(memories);
  const isKept = !isRefused && hasMemoryAtVespers(file, memories);
  const { recorder } = memories.dayInput.decisions;
  if (!isKept) recordStep(recorder, 'concurrence.day-memory-without-vespers', { file });
  return isKept;
}

/** Seuil des mémoires du lendemain, à ses Ires Vêpres (l. 1548-1553). */
function computeNextDayLimit({ rank, title }: EveningMemories): number {
  if (SUNDAY_FERIA_OR_OCTAVE.test(title) || rank < 5) return 1.1;
  return rank >= 6 ? 4.2 : 2.2;
}

/**
 * Vrai si une mémoire du lendemain est gardée : un dimanche, à ses Ires Vêpres (l. 1470 : rien aux IIes Vêpres du jour ;
 * l. 1555-1580). CR n. 27, 108a (à vérifier).
 */
function isNextDayMemoryKept(file: FileId, memories: EveningMemories): boolean {
  if (memories.said === 'same-day') return false;
  const office = readOfficeString(file, memories.nextInput);
  return (
    office !== null &&
    /Dominica/i.test(office.rank?.line ?? '') &&
    (office.rank?.rank ?? 0) >= computeNextDayLimit(memories) &&
    !matchesRule(office.rule, /No prima vespera/i)
  );
}

/**
 * Mémoires des deux jours que les Vêpres peuvent garder, dans l'ordre. Un office du jour écarté est noté : il n'a pas
 * ces Vêpres.
 * @param memories Office dit, et mémoires avant les filtres.
 */
export function filterEveningMemories(memories: EveningMemories): FilteredMemories {
  return {
    dayMemories: memories.dayMemories.filter((file) => isDayMemoryKept(file, memories)),
    nextDayMemories: memories.nextDayMemories.filter((file) => isNextDayMemoryKept(file, memories)),
  };
}
