// Concurrence, d'après horascommon.pl de Divinum Officium (`concurrence`, l. 919-1440, rubriques de 1960)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Concurrence : les Vêpres du jour, ou les Ires du lendemain (phase 5, lot L6 ; `docs/office.md`, section 3.2).
 * DO compare des **nombres** de rang, dans un ordre qui compte ; ses branches sont portées une à une, dans le même
 * ordre. Chacune a sa règle au catalogue (`concurrence.…`), et dit pourquoi.
 *
 * Non porté, faute de cas possible sous les rubriques de 1960 (une fois passé `hasNoFirstVespers`, le lendemain vaut
 * toujours 5 ou plus) :
 * - `$weekname =~ /Pasc[07]/` (l. 1069) : variable jamais posée ;
 * - jour d'octave ramené au rang 4.99 (« In Octava », l. 979-984) : aucun office vu à ses IIes Vêpres n'a ce titre, sur les
 *   69 types d'année (test avec la base) ;
 * - lendemain sous 2.1 (l. 1249-1252) : rang toujours supérieur ;
 * - Ires Vêpres d'un lendemain de rang 5 (l. 1288-1291) : la règle du dimanche ou de la fête du Seigneur les a déjà ;
 * - « a capitulo » (l. 1354-1399) et jour plus fort (l. 1412-1438) : pris avant, avec l'égalité de rang (l. 1345-1346).
 *
 * Les filtres des mémoires (l. 1444-1581) sont à part (`memory-filters.ts`, lot L7). Ce module rend les listes telles que
 * les branches les laissent (`dayMemories`, `nextDayMemories`).
 */
import type { FileId } from '@vigilia/content-schema';
import {
  EMPTY_SIDE,
  readSideLine,
  readSideTitle,
  type OccurrenceSide,
} from '../precedence/occurrence-state.ts';
import { readSetupRank } from '../precedence/commemoration-limit.ts';
import { matchesRule } from '../data/rule-lines.ts';
import type { DayOfWeek } from '../dates/civil-date.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { PRIVILEGED_RANKS, SUNDAY_FERIA_OR_OCTAVE } from './memory-filters.ts';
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
type BranchResult = Omit<ConcurrenceResult, 'dayTemporal'>;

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
type ComparedDay = {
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
type Comparison = {
  readonly next: OfficeView;
  readonly today: ComparedDay;
  readonly dayOfWeek: DayOfWeek;
};

const DOMINICA = /Dominica/i;
const LORDS_FEAST = /Festum Domini/i;

/**
 * Mémoire du jour. Si l'occurrence ne l'a pas posée, DO garde celle qu'a donnée l'office du lendemain, calculé le
 * premier (`CommemorationEntries.isRetainedSet`).
 */
function readRetained(view: OfficeView, previous: RetainedMemory | null): RetainedMemory | null {
  const { retained, retainedRank, isRetainedSet } = view.memory;
  if (!isRetainedSet) return previous;
  return retained === null ? null : { file: retained, rank: retainedRank };
}

/** Le lendemain est un dimanche, ou la Trinité, mais pas Pâques (l. 1014-1016). */
function isNextDaySunday(next: OfficeView): boolean {
  const title = readSideTitle(next.occurrence.state.temporal);
  return /(?<!De )Dominica|Trinitatis/i.test(title) && !/Dominica Resurrectionis/i.test(title);
}

/** Ôte de la tête de la liste la mémoire du temps (l. 1020-1032). */
function dropTemporalMemory(day: ComparedDay): ComparedDay {
  const [first, ...others] = day.memories;
  if (first === undefined || !/tempora/i.test(first)) return day;
  const [second] = others;
  const retained =
    second === undefined ? null : { file: second, rank: readSetupRank(second, day.view.input).rank };
  return { ...day, memories: others, retained };
}

/**
 * Samedi, si le lendemain est un dimanche : le temporal du jour disparaît, comme office et comme mémoire (l.
 * 1014-1041 ; CR n. 27). Un saint garde son office.
 */
function prepareSameDay({ next, sameDay }: ConcurrenceInput): ComparedDay {
  const { winning, origin } = sameDay;
  const { temporal, sanctoral } = sameDay.occurrence.state;
  const day: ComparedDay = {
    view: sameDay,
    winning,
    title: readSideTitle(winning),
    temporal,
    memories: sameDay.memory.entries,
    retained: readRetained(sameDay, readRetained(next, null)),
  };
  if (!isNextDaySunday(next)) return day;
  const isSaint = origin === 'sanctoral' && !/infra octavam Nativitatis$/i.test(readSideTitle(sanctoral));
  const kept = isSaint ? dropTemporalMemory(day) : { ...day, winning: EMPTY_SIDE };
  return { ...kept, temporal: EMPTY_SIDE };
}

/**
 * Le lendemain n'a pas d'Ires Vêpres (l. 1042-1083, sauf l. 1072 : `findNoFirstVespers`). Règles : CR n. 13, 27, 34, 37
 * (à vérifier).
 */
function hasNoFirstVespers({ next, today, dayOfWeek }: Comparison): boolean {
  const { winning } = next;
  const line = readSideLine(winning);
  const title = readSideTitle(winning);
  const todayLine = readSideLine(today.winning);
  const isLordsFeastOnSunday = matchesRule(winning.rule, LORDS_FEAST) && dayOfWeek === 6;
  return (
    matchesRule(winning.rule, /No prima vespera/i) ||
    winning.value < (DOMINICA.test(title) || isLordsFeastOnSunday ? 5 : 6) ||
    (/Feria|Sabbato|Vigilia|Quat[t]*uor/i.test(line) &&
      !/in Vigilia Epi|in octava|infra octavam|Dominica|C10/i.test(line)) ||
    (/infra octavam|Vigilia Pent/i.test(line) &&
      !DOMINICA.test(line) &&
      today.view.origin === next.origin &&
      /infra octavam|post Octavam Asc|Quat.*Pent|Dominica (Resurrectionis|Pentecostes)/i.test(todayLine)) ||
    (/C10/i.test(line) && /C1[01]/i.test(todayLine)) ||
    /Dominica Resurrectionis|Patrocinii S. Joseph/i.test(line) ||
    (/octav/i.test(line) && !/dominica|cum Octava/i.test(line) && winning.value < 6)
  );
}

/**
 * Vêpres du jour, sans regarder les rangs (l. 1042-1139) : la règle qui le dit, ou `null`. Le 1er janvier est à part
 * (l. 1072) : devant le dimanche 2 janvier, l'office du saint Nom a des Ires Vêpres (CR n. 37c), et c'est le jour qui
 * l'emporte (n. 104), sans mémoire de lui (n. 112a, à vérifier).
 */
function findNoFirstVespers(comparison: Comparison): ConcurrenceRuleId | null {
  if (hasNoFirstVespers(comparison)) return 'concurrence.no-first-vespers';
  return /01-01/.test(comparison.today.winning.file ?? '') ? 'concurrence.new-year-day-kept' : null;
}

/** Texte de la mémoire gardé alors (l. 1121-1124). */
function keepMemoryTitle(title: string, retained: RetainedMemory | null): string {
  const isKept =
    /Dominica|Advent|Quadr|Pass|Asc/i.test(title) ||
    ((retained?.rank ?? 0) >= 2.1 && !/ad Laudes|Rogatio/i.test(title));
  return isKept ? title : '';
}

/** Vêpres du jour, rien du lendemain (l. 1231-1262) : la règle qui le dit, ou `null`. */
function findNothingOfNext({ next, today, dayOfWeek }: Comparison): ConcurrenceRuleId | null {
  const { value: rank, rule, file } = today.winning;
  const { value: nextRank, rule: nextRule, file: nextFile } = next.winning;
  const isLordsFeast = matchesRule(rule, LORDS_FEAST);
  if (rank >= (dayOfWeek < 6 ? 6 : 7) && nextRank < 6) {
    // Le seul cas de 1583 à 4099 est Noël un samedi : un dimanche n'est pas trop faible, sa mémoire est privilégiée (CR n.
    // 108a) ; c'est Noël qui l'exclut (n. 112b, à vérifier).
    const isChristmas = /12-25/.test(file ?? '') && DOMINICA.test(readSideTitle(next.winning));
    return isChristmas ? 'concurrence.christmas-before-sunday' : 'concurrence.next-day-too-low';
  }
  if (rank >= 6 && nextRank < rank && isLordsFeast && matchesRule(nextRule, LORDS_FEAST)) {
    return 'concurrence.lords-feasts-first-kept';
  }
  const isLesserSunday =
    DOMINICA.test(readSideLine(next.winning)) && !/Nat1/i.test(today.view.week) && nextRank <= 5;
  if (isLesserSunday && rank >= 5 && isLordsFeast) return 'concurrence.lords-feast-before-sunday';
  if (/Pent02-5/.test(file ?? '') && /07-01$/.test(nextFile ?? '')) {
    return 'concurrence.sacred-heart-before-precious-blood';
  }
  return null;
}

/** Vêpres du lendemain, rien du jour (l. 1264-1291) : la règle qui le dit, ou `null`. */
function findNothingOfSameDay({ next, today }: Comparison): ConcurrenceRuleId | null {
  const { value: rank, rule, file } = today.winning;
  const { value: nextRank, rule: nextRule, file: nextFile } = next.winning;
  const nextTitle = readSideTitle(next.winning);
  if (rank < 2 && !(rank === 1.15 && /tempora/i.test(file ?? ''))) return 'concurrence.same-day-too-low';
  if (DOMINICA.test(nextTitle) || matchesRule(nextRule, LORDS_FEAST)) {
    const isLow = rank < (nextRank >= 6 ? 6 : 5);
    if (isLow || DOMINICA.test(today.title) || matchesRule(rule, LORDS_FEAST)) {
      return 'concurrence.sunday-or-lords-feast-next';
    }
  }
  const isKeptUnderFirstClass = PRIVILEGED_RANKS.includes(rank) || rank >= 4.2;
  if (nextRank >= 6 && !isKeptUnderFirstClass && !SUNDAY_FERIA_OR_OCTAVE.test(nextTitle)) {
    return 'concurrence.first-class-next';
  }
  return /12-25|01-01/.test(nextFile ?? '') ? 'concurrence.christmas-or-new-year-eve' : null;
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

/** Entre deux jours du temporal, une mémoire du jour reste (l. 1149-1158). */
function keepsMemoryBetweenTemporals({ next, today }: Comparison): boolean {
  const { value, rule } = next.winning;
  return (
    value < 7 &&
    value !== 6.5 &&
    value !== 6 &&
    (today.retained?.rank ?? 0) > 2 &&
    !matchesRule(rule, /no commemoratio/i)
  );
}

/** Mémoires du jour gardées ou toutes ôtées. */
function keepMemories(day: ComparedDay, isKept: boolean): Pick<BranchResult, 'retained' | 'dayMemories'> {
  return isKept ? { retained: day.retained, dayMemories: day.memories } : { retained: null, dayMemories: [] };
}

/** Vêpres du jour, sans le lendemain. */
function sayOnlySameDay(ruleId: ConcurrenceRuleId, { today }: Comparison, memoryTitle: string): BranchResult {
  const memories = keepMemories(today, true);
  return { ruleId, said: 'same-day', commemorated: null, ...memories, memoryTitle, nextDayMemories: [] };
}

/** Deux jours du temporal (l. 1140-1176 ; CR n. 13, 27, à vérifier). */
function resolveTwoTemporals(comparison: Comparison): BranchResult {
  const { next, today } = comparison;
  const isNextSaid =
    next.winning.value >= today.winning.value || matchesRule(today.temporal.rule, /No secunda vespera/i);
  const nextDayMemories = next.memory.entries;
  if (!isNextSaid) {
    const ruleId = 'concurrence.temporal-same-day';
    return { ...sayOnlySameDay(ruleId, comparison, today.view.memoryTitle), nextDayMemories };
  }
  return {
    ruleId: 'concurrence.temporal-next-day',
    said: 'next',
    commemorated: null,
    ...keepMemories(today, keepsMemoryBetweenTemporals(comparison)),
    memoryTitle: next.memoryTitle,
    nextDayMemories,
  };
}

/** Un des deux offices l'emporte, et fait mémoire de l'autre (l. 1213-1230, 1345-1353, 1400-1411). */
function sayWithMemory(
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

/** Un saint, ou l'office du samedi, d'un côté au moins (l. 1177-1440). */
function resolveWithSaint(comparison: Comparison): BranchResult {
  const { next, today } = comparison;
  const rank = today.winning.value;
  const nextRank = next.winning.value;
  const isFirstClassBeforeSunday =
    rank >= 6 &&
    nextRank > rank &&
    today.view.origin === 'sanctoral' &&
    next.origin === 'temporal' &&
    DOMINICA.test(readSideTitle(next.winning));
  if (isFirstClassBeforeSunday) {
    return sayWithMemory('concurrence.first-class-feast-before-sunday', 'same-day', comparison);
  }
  const nothingOfNext = findNothingOfNext(comparison);
  if (nothingOfNext !== null) return sayOnlySameDay(nothingOfNext, comparison, today.view.memoryTitle);
  const nothingOfSameDay = findNothingOfSameDay(comparison);
  if (nothingOfSameDay !== null) {
    return {
      ruleId: nothingOfSameDay,
      said: 'next',
      commemorated: null,
      ...keepMemories(today, keepsPrivilegedMemory(comparison)),
      memoryTitle: next.memoryTitle,
      nextDayMemories: next.memory.entries,
    };
  }
  return rank >= nextRank
    ? sayWithMemory('concurrence.same-day-with-memory', 'same-day', comparison)
    : sayWithMemory('concurrence.next-day-with-memory', 'next', comparison);
}

function compareOffices(comparison: Comparison): BranchResult {
  const { next, today } = comparison;
  const noFirstVespers = findNoFirstVespers(comparison);
  if (noFirstVespers !== null) {
    const title = keepMemoryTitle(today.view.memoryTitle, today.retained);
    return sayOnlySameDay(noFirstVespers, comparison, title);
  }
  const areBothTemporal = today.view.origin === 'temporal' && next.origin === 'temporal';
  if (areBothTemporal && !/C10/.test(next.winning.file ?? '')) return resolveTwoTemporals(comparison);
  return resolveWithSaint(comparison);
}

/**
 * Office des Vêpres, et de Complies. Règles : CR n. 13, 27, 34, 37, 103-105, 112 (à vérifier), notées avec les
 * deux offices comparés.
 *
 * Un cas que DO laisse sans office n'en laisse pas ici : si le dimanche du lendemain a ôté le jour, et que ce
 * dimanche n'a pas d'Ires Vêpres, l'office du jour est dit. Aucun soir de 1583 à 4099 (test avec la base, une année
 * de chaque type).
 * @param input Les deux offices, et la férie du jour civil.
 */
export function resolveConcurrence(input: ConcurrenceInput): ConcurrenceResult {
  const { next, sameDay, dayOfWeek } = input;
  const today = prepareSameDay(input);
  const result = compareOffices({ next, today, dayOfWeek });
  const { recorder } = sameDay.input.decisions;
  const describe = (view: OfficeView): string => view.winning.file ?? '—';
  recordStep(recorder, result.ruleId, { sameDay: describe(sameDay), next: describe(next) });
  return { ...result, dayTemporal: today.temporal };
}
