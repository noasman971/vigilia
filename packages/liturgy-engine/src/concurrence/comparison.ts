// Issues de la concurrence, d'après horascommon.pl de Divinum Officium (`concurrence`, l. 919-1440, rubriques de 1960)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Ce que la concurrence compare, et les issues qu'elle peut rendre (phase 5, lots L6 et L7 ; `docs/office.md`, section
 * 3.2). Les branches sont dans `concurrence.ts`, les points de décision dans `concurrence-decisions.ts`.
 */
import type { FileId } from '@vigilia/content-schema';
import type { DayOfWeek } from '../dates/civil-date.ts';
import { readSideTitle, type OccurrenceSide } from '../precedence/occurrence-state.ts';
import { PRIVILEGED_RANKS } from './memory-filters.ts';
import { describeConcurrentTitle } from './memory-title.ts';
import type { OfficeView } from './office-view.ts';

/** Règles qui choisissent l'office du soir. */
export type ConcurrenceRuleId =
  | 'concurrence.no-first-vespers'
  | 'concurrence.new-year-day-kept'
  | 'concurrence.temporal-next-day'
  | 'concurrence.temporal-same-day'
  | 'concurrence.first-class-feast-before-sunday'
  | 'concurrence.christmas-before-sunday'
  | 'concurrence.next-day-too-low'
  | 'concurrence.lords-feasts-first-kept'
  | 'concurrence.lords-feast-before-sunday'
  | 'concurrence.sacred-heart-before-precious-blood'
  | 'concurrence.same-day-too-low'
  | 'concurrence.sunday-or-lords-feast-next'
  | 'concurrence.first-class-next'
  | 'concurrence.christmas-or-new-year-eve'
  | 'concurrence.same-day-with-memory'
  | 'concurrence.same-class-lords-feasts'
  | 'concurrence.next-day-with-memory';

/** Mémoire retenue le soir (`$commemoratio`), avec son rang (`$comrank`). */
export type RetainedMemory = { readonly file: FileId; readonly rank: number };

/** Issue de la concurrence. */
export type ConcurrenceResult = {
  readonly ruleId: ConcurrenceRuleId;
  /** `next` : Ires Vêpres du lendemain (côté 1). `same-day` : IIes Vêpres du jour (côté 3). */
  readonly said: 'next' | 'same-day';
  /** Office sur lequel l'autre l'emporte, et dont les Vêpres font mémoire ; `null` : rien de l'autre. */
  readonly commemorated: 'next' | 'same-day' | null;
  /** Vrai si cette mémoire se dit malgré « no commemoratio » dans la [Rule] de l'office dit (`newYearsEveConcurrence`). */
  readonly isMemoryImposed?: boolean;
  /** Mémoire retenue : cet autre office, une mémoire du jour, ou `null`. */
  readonly retained: RetainedMemory | null;
  /** Texte de la mémoire (`$dayname[2]`). */
  readonly memoryTitle: string;
  /** Mémoires du jour (`@commemoentries`), avant les filtres. */
  readonly dayMemories: readonly FileId[];
  /** Mémoires du lendemain (`@ccommemoentries`), avant les filtres. */
  readonly nextDayMemories: readonly FileId[];
  /** Temporal du jour que lisent les filtres (`@trank`) ; vide si le lendemain est un dimanche. */
  readonly dayTemporal: OccurrenceSide;
};

/** Issue d'une branche, sans le temporal du jour, qu'aucune ne change. */
export type BranchResult = Omit<ConcurrenceResult, 'dayTemporal'>;

/** Les deux offices du soir, et le jour où l'on est. */
export type ConcurrenceInput = {
  /** Lendemain, vu de la veille. */
  readonly next: OfficeView;
  /** Jour, à ses secondes Vêpres. */
  readonly sameDay: OfficeView;
  /** Férie du jour civil. */
  readonly dayOfWeek: DayOfWeek;
};

/** Le jour, tel que la concurrence le compare : `prepareSameDay` peut l'avoir vidé. */
export type ComparedDay = {
  readonly view: OfficeView;
  /** Gagnant (`$winner`, `%winner`, `$rank`) ; vide si le dimanche du lendemain l'a ôté. */
  readonly winning: OccurrenceSide;
  /** Titre du gagnant (`$wrank[0]`), gardé même alors. */
  readonly title: string;
  /** Temporal du jour (`%tempora`, `@trank`) ; vide de même. */
  readonly temporal: OccurrenceSide;
  readonly memories: readonly FileId[];
  readonly retained: RetainedMemory | null;
};

/** Offices comparés. */
export type Comparison = {
  readonly next: OfficeView;
  readonly today: ComparedDay;
  readonly dayOfWeek: DayOfWeek;
};

/** Titre d'un dimanche. */
export const DOMINICA = /Dominica/i;
/** Mot de la [Rule] d'une fête du Seigneur. */
export const LORDS_FEAST = /Festum Domini/i;

/** Mémoires du jour gardées ou toutes ôtées. */
export function keepMemories(
  day: ComparedDay,
  isKept: boolean,
): Pick<BranchResult, 'retained' | 'dayMemories'> {
  return isKept ? { retained: day.retained, dayMemories: day.memories } : { retained: null, dayMemories: [] };
}

/** Vêpres du jour, sans le lendemain. */
export function sayOnlySameDay(
  ruleId: ConcurrenceRuleId,
  { today }: Comparison,
  memoryTitle: string,
): BranchResult {
  const memories = keepMemories(today, true);
  return { ruleId, said: 'same-day', commemorated: null, ...memories, memoryTitle, nextDayMemories: [] };
}

/** Aux Ires Vêpres « rien du jour », la mémoire d'une férie privilégiée ou d'un dimanche reste (l. 1297-1299). */
function keepsPrivilegedMemory({ next, today }: Comparison): boolean {
  const nextFile = next.winning.file ?? '';
  return (
    today.retained !== null &&
    PRIVILEGED_RANKS.includes(today.retained.rank) &&
    !/12-25|01-01/.test(nextFile) &&
    !(/07-01/.test(nextFile) && /Sangu|Cor[dp]/.test(readSideTitle(today.temporal)))
  );
}

/** Ires Vêpres du lendemain, sans l'office du jour. */
export function sayOnlyNext(ruleId: ConcurrenceRuleId, comparison: Comparison): BranchResult {
  const { next, today } = comparison;
  return {
    ruleId,
    said: 'next',
    commemorated: null,
    ...keepMemories(today, keepsPrivilegedMemory(comparison)),
    memoryTitle: next.memoryTitle,
    nextDayMemories: next.memory.entries,
  };
}

/** Un des deux offices l'emporte, et fait mémoire de l'autre (l. 1213-1230, 1345-1353, 1400-1411). */
export function sayWithMemory(
  ruleId: ConcurrenceRuleId,
  said: ConcurrenceResult['said'],
  { next, today }: Comparison,
): BranchResult {
  const commemorated = said === 'next' ? 'same-day' : 'next';
  const other = commemorated === 'next' ? next.winning : today.view.winning;
  const retained = other.file === null ? null : { file: other.file, rank: other.value };
  return {
    ruleId,
    said,
    commemorated,
    retained,
    memoryTitle: describeConcurrentTitle(other),
    dayMemories: today.memories,
    nextDayMemories: next.memory.entries,
  };
}
