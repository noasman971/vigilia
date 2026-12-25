/**
 * Points de décision de la concurrence (phase 5, lot L7 ; `docs/office.md`, section 3.6 ; registre
 * `docs/decisions-rubriques.md`, groupe `office-phase-5`). Chacun part de l'issue de Divinum Officium, que l'option `do`
 * rend telle quelle. Écrits pour Vigilia : aucun code de DO n'est porté ici.
 *
 * Une issue n'a jamais qu'une décision, notée avec la règle qui choisit l'office. Les confirmations, qui ne changent
 * rien, ont leur propre étape.
 */
import { confirmWithTrace, decideWithTrace } from '../calendar/calendar-decisions.ts';
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { confirmAllSoulsWithoutFirstVespers, isAllSouls } from '../precedence/evening-restrictions.ts';
import { readSideTitle } from '../precedence/occurrence-state.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import {
  DOMINICA,
  LORDS_FEAST,
  sayOnlyNext,
  sayOnlySameDay,
  sayWithMemory,
  type BranchResult,
  type Comparison,
  type ConcurrenceInput,
} from './comparison.ts';
import { SUNDAY_FERIA_OR_OCTAVE } from './memory-filters.ts';

/** Issue d'une branche, et la décision du registre qui l'a choisie, ou `null`. */
export type DecidedBranch = { readonly branch: BranchResult; readonly decision: AppliedDecision | null };

/** Issue en mots : c'est sur elle que se juge si deux options divergent. */
function describeBranch({ said, commemorated }: BranchResult): string {
  const [office, other] = said === 'next' ? ['du lendemain', 'du jour'] : ['du jour', 'du lendemain'];
  return `Vêpres ${office}, ${commemorated === null ? 'rien' : 'mémoire'} ${other}`;
}

const readDecisions = ({ today }: Comparison): DecisionContext => today.view.input.decisions;

/** Classe d'un jour, d'après les nombres de DO (`docs/office.md`, 3.2) ; `null` sous la IIe classe. */
function readHighClass(rank: number): 1 | 2 | null {
  if (rank >= 6) return 1;
  return rank >= 5 ? 2 : null;
}

/**
 * Vêpres du jour qui précède, à classe égale (CR n. 105), avec la mémoire du suivant, sauf entre deux fêtes du Seigneur
 * ou entre une telle fête et un dimanche (n. 112a, 112b).
 */
function keepPrecedingDay(comparison: Comparison, branch: BranchResult): BranchResult {
  if (branch.said === 'same-day') return branch;
  const { next, today } = comparison;
  const isExcluded =
    matchesRule(today.winning.rule, LORDS_FEAST) &&
    (matchesRule(next.winning.rule, LORDS_FEAST) || DOMINICA.test(readSideTitle(next.winning)));
  return isExcluded
    ? sayOnlySameDay('concurrence.same-class-lords-feasts', comparison, today.view.memoryTitle)
    : sayWithMemory('concurrence.same-day-with-memory', 'same-day', comparison);
}

/**
 * Deux jours de même classe (`sameClassConcurrence`). DO compare ses nombres : d'ordinaire le jour garde ses Vêpres, mais
 * un nombre plus haut, ou « Festum Domini » des deux côtés, peut donner celles du lendemain (1er juillet 2038). La veille
 * de Noël n'entre pas ici : l'office d'une vigile finit quand la fête commence (CR n. 34).
 * @param comparison Offices comparés.
 * @param branch Issue de DO.
 */
export function decideSameClass(comparison: Comparison, branch: BranchResult): DecidedBranch {
  const dayClass = readHighClass(comparison.today.winning.value);
  const isSameClass = dayClass !== null && dayClass === readHighClass(comparison.next.winning.value);
  if (!isSameClass || branch.ruleId === 'concurrence.christmas-or-new-year-eve') {
    return { branch, decision: null };
  }
  const { value, decision } = decideWithTrace(
    'sameClassConcurrence',
    { do: () => branch, 'preceding-day': () => keepPrecedingDay(comparison, branch) },
    readDecisions(comparison),
    describeBranch,
  );
  return { branch: value, decision };
}

/**
 * Fête de IIe classe, puis fête de Ire classe (`secondClassFeastBeforeFirstClass`). DO retient la fête du jour comme
 * mémoire, parce que son rang passe 4,2 (`hc` l. 1276-1280), sans la dire ensuite (`or` l. 259, 670-677). CR n. 111a et le
 * tableau de la concurrence (code 3) : rien du jour. Aucun soir de 2020-2050.
 * @param comparison Offices comparés.
 * @param branch Issue de DO : Vêpres du lendemain, mémoire du jour.
 */
export function decideSecondClassFeast(comparison: Comparison, branch: BranchResult): DecidedBranch {
  const { next, today } = comparison;
  const isConcerned =
    today.view.origin === 'sanctoral' &&
    readHighClass(today.winning.value) === 2 &&
    readHighClass(next.winning.value) === 1 &&
    !SUNDAY_FERIA_OR_OCTAVE.test(today.title);
  if (!isConcerned) return { branch, decision: null };
  const { value, decision } = decideWithTrace(
    'secondClassFeastBeforeFirstClass',
    { do: () => branch, 'nothing-of-day': () => sayOnlyNext('concurrence.first-class-next', comparison) },
    readDecisions(comparison),
    describeBranch,
  );
  return { branch: value, decision };
}

/**
 * 31 décembre au soir (`newYearsEveConcurrence`) : le jour qui finit, dans l'octave ou dimanche, a-t-il sa mémoire aux
 * Ires Vêpres du 1er janvier ? DO : non (`hc` l. 1283) ; sa [Rule] du 1er janvier dit aussi « no commemoratio », que
 * l'autre option passe.
 * @param comparison Offices comparés.
 * @param branch Issue de DO : Vêpres du lendemain, rien du jour.
 */
export function decideNewYearsEve(comparison: Comparison, branch: BranchResult): DecidedBranch {
  const isNewYearsEve =
    branch.ruleId === 'concurrence.christmas-or-new-year-eve' &&
    /01-01/.test(comparison.next.winning.file ?? '');
  if (!isNewYearsEve) return { branch, decision: null };
  const { value, decision } = decideWithTrace(
    'newYearsEveConcurrence',
    {
      do: () => branch,
      'commemorate-day': () => ({
        ...sayWithMemory('concurrence.next-day-with-memory', 'next', comparison),
        isMemoryImposed: true,
      }),
    },
    readDecisions(comparison),
    describeBranch,
  );
  return { branch: value, decision };
}

/**
 * Samedi d'une octave de Ire classe (`firstClassOctaveDaysConcurrence`). Samedi de la Pentecôte : les Ires Vêpres de la
 * Trinité sont écrites (CR n. 76c, 77), sous les deux options. Samedi in Albis : aucun texte ne nomme ce soir ; DO dit
 * les Ires Vêpres du dimanche (CR n. 13, 27), l'autre lecture suit n. 105.
 * @param comparison Offices comparés.
 * @param branch Issue de DO : Vêpres du lendemain, rien du jour.
 */
export function decideOctaveSaturday(comparison: Comparison, branch: BranchResult): DecidedBranch {
  const file = comparison.today.view.winning.file ?? '';
  if (!/Pasc[07]-6/.test(file)) return { branch, decision: null };
  const { value, decision } = decideWithTrace(
    'firstClassOctaveDaysConcurrence',
    {
      do: () => branch,
      'preceding-day': () =>
        /Pasc0-6/.test(file)
          ? sayWithMemory('concurrence.same-day-with-memory', 'same-day', comparison)
          : branch,
    },
    readDecisions(comparison),
    describeBranch,
  );
  return { branch: value, decision };
}

/** Une fête du Seigneur de IIe classe prend la place du dimanche (CR n. 37c, 112b ; TAB, note 3). */
function noteLordsFeastForSunday({ next, dayOfWeek, sameDay }: ConcurrenceInput, branch: BranchResult): void {
  const { winning } = next;
  const isConcerned =
    dayOfWeek === 6 &&
    branch.said === 'next' &&
    readHighClass(winning.value) === 2 &&
    matchesRule(winning.rule, LORDS_FEAST);
  if (!isConcerned) return;
  const { decisions } = sameDay.input;
  const { decision } = confirmWithTrace(
    'lordsFeastReplacingSundayConcurrence',
    'premières Vêpres, comme le dimanche',
    decisions,
    (value) => value,
  );
  const parameters = { next: winning.file ?? '—' };
  recordStep(decisions.recorder, 'concurrence.lords-feast-for-sunday', parameters, decision);
}

/** Immaculée Conception et IIe dimanche de l'Avent, l'un après l'autre ou le même jour (CR n. 15, 104, 105). */
function noteImmaculateConception({ next, sameDay }: ConcurrenceInput, branch: BranchResult): void {
  const nextFiles = [next.winning.file, next.occurrence.state.temporal.file];
  const files = [sameDay.winning.file, ...nextFiles];
  const isConcerned =
    files.some((file) => /Sancti\/12-08/.test(file ?? '')) && files.some((file) => /Adv2-0/.test(file ?? ''));
  if (!isConcerned) return;
  const { decisions } = sameDay.input;
  const { value: said, decision } = confirmWithTrace(
    'immaculateConceptionVespers',
    (branch.said === 'next' ? next : sameDay).winning.file ?? '—',
    decisions,
    (file) => `Vêpres de ${file}`,
  );
  const parameters = { file: said };
  recordStep(decisions.recorder, 'concurrence.immaculate-and-sunday', parameters, decision);
}

/**
 * Les défunts le 3 novembre, quand le 2 est un dimanche : pas de premières Vêpres non plus. Le 1er au soir, l'étape est
 * notée avec les restrictions du soir (`evening-restrictions.ts`), qui ôtent leur rang aux défunts.
 */
function noteTransferredAllSouls({ next, sameDay }: ConcurrenceInput): void {
  if (!isAllSouls(next.winning)) return;
  const { decisions } = sameDay.input;
  const parameters = { file: next.winning.file ?? '—' };
  const decision = confirmAllSoulsWithoutFirstVespers(decisions);
  recordStep(decisions.recorder, 'concurrence.eve-of-all-souls', parameters, decision);
}

/**
 * Confirmations du registre : Ires Vêpres d'une fête du Seigneur à la place d'un dimanche, Immaculée Conception, défunts.
 * DO y suit les règles écrites.
 * @param input Les deux offices du soir.
 * @param branch Issue retenue.
 */
export function noteConfirmations(input: ConcurrenceInput, branch: BranchResult): void {
  noteLordsFeastForSunday(input, branch);
  noteImmaculateConception(input, branch);
  noteTransferredAllSouls(input);
}
