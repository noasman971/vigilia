// Mémoires des Vêpres, d'après orationes.pl de Divinum Officium (`oratio`, l. 248-601) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoires des Vêpres (phase 5, lot L7 ; `docs/office.md`, section 3.4). DO les insère dans cet ordre, puis les trie par
 * leur clé, en chaînes :
 *
 * 1. mémoires incluses dans l'office dit ;
 * 2. l'autre office de la concurrence, clé 1000 (4400 : jour dans l'octave de l'Épiphanie), et ses mémoires incluses ;
 * 3. offices empêchés du lendemain, puis du jour, que les filtres ont laissés (`concurrence/memory-filters.ts`), et
 *    leurs mémoires incluses.
 *
 * Aucune mémoire le soir d'un jour du rang le plus haut (7), chez DO ; celle du lendemain est une question
 * (`concurrentUnderHighestRank`). Une seule aux jours de IIe classe ou plus. Pas de vigile :
 * elle n'a pas de Vêpres. Règles : CR n. 104-114 (à vérifier).
 *
 * La concurrence peut annoncer la mémoire de l'autre office, et DO ne pas la dire : une étape le note.
 */
import type { FileId } from '@vigilia/content-schema';
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { readOfficeString } from '../calendar/office-string.ts';
import { readHeaderSection } from '../data/office-header.ts';
import { matchesRule, parseRuleLines, type RuleLines } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { HourCommemoration, HourCommemorationOrigin, OfficeSide } from '../office/office-types.ts';
import type { OccurrenceInput } from '../precedence/occurrence-state.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import { identifyCommemoratedOffice } from './commemoration.ts';
import {
  computeOfficeKey,
  createInsertion,
  describeCommemorationIds,
  insertCommemoration,
  insertEmbeddedPieces,
  listInsertedCommemorations,
  selectInsertedCommemorations,
  type Insertion,
} from './commemoration-insertion.ts';
import { isOfficeCommemorationComposed, type CommemorationDay } from './commemoration-sources.ts';

/** Côté d'un office aux Vêpres. */
export type VespersSide = Exclude<OfficeSide, 2>;

/** Vêpres d'un office : ce que la concurrence, les filtres et la préséance ont laissé. */
export type VespersOffice = {
  /** Jour de l'office dit. `input` lit le jour civil, avec la semaine de l'office. */
  readonly day: CommemorationDay;
  /** Lecture d'un office du lendemain : sa semaine du mois (`$flag` d'`officestring`). */
  readonly nextInput: OccurrenceInput;
  readonly side: VespersSide;
  /**
   * Autre office de la concurrence (`$cwinner`, `$cvespera`), ou `null`. `isImposed` : sa mémoire se dit malgré « no
   * commemoratio » dans la [Rule] de l'office dit (`newYearsEveConcurrence`).
   */
  readonly concurrent: {
    readonly file: FileId;
    readonly side: VespersSide;
    readonly isImposed?: boolean;
  } | null;
  /** Mémoires du lendemain (`@ccommemoentries`), filtrées. */
  readonly nextDayMemories: readonly FileId[];
  /** Mémoires du jour (`@commemoentries`), filtrées. */
  readonly dayMemories: readonly FileId[];
  /** Temporal que l'occurrence a mis en tête (mémoire « du temps » de DO), ou `null`. */
  readonly temporal: FileId | null;
};

/** Octave (`$octavestring`, l. 254) : fait lire [Commemoratio] même aux IIes Vêpres. */
const OCTAVE = /!.*?(?:O[ckt]t[aá]|Octava)/i;
/** Même mot, sans l'accent (l. 281, 408). */
const PLAIN_OCTAVE = /!.*O[ckt]ta/i;

/** Clé de l'office de la concurrence (l. 379-396) : la première, sauf dans l'octave de l'Épiphanie. */
const CONCURRENT_KEY = '1000';
const EPIPHANY_OCTAVE_KEY = '4400';

/** Office dont on lit les mémoires incluses. */
type EmbeddingOffice = {
  readonly file: FileId;
  readonly side: VespersSide;
  readonly ruleLines: RuleLines;
  /** Fichiers dont [Commemoratio] vaut aussi aux IIes Vêpres. */
  readonly usualFile: RegExp;
  readonly octave: RegExp;
  readonly hasOctaveKey: boolean;
};

/**
 * Section des mémoires incluses (l. 278-284, 403-411, 513-521) : `[Commemoratio <côté>]`, sinon `[Commemoratio]`, qui ne
 * vaut aux IIes Vêpres que pour le temporal ou une octave.
 */
function readEmbeddedSection(office: EmbeddingOffice, { input }: CommemorationDay): string {
  const { file, side, usualFile, octave } = office;
  const read = (section: string) =>
    readHeaderSection(input.data, { domain: input.domain, file, section }, input.conditions);
  const own = read(`Commemoratio ${side}`);
  if (own !== null) return own;
  const common = read('Commemoratio') ?? '';
  return side !== 3 || usualFile.test(file) || octave.test(common) ? common : '';
}

/** Mémoires incluses d'un office. */
function insertEmbedded(office: EmbeddingOffice, day: CommemorationDay, insertion: Insertion): void {
  const { file, side, ruleLines, hasOctaveKey } = office;
  const text = readEmbeddedSection(office, day);
  insertEmbeddedPieces({ file, text, side, ruleLines, hasOctaveKey }, day, insertion);
}

/** Mémoires incluses dans l'office dit (l. 270-338). */
function insertWinnerEmbedded({ day, side }: VespersOffice, insertion: Insertion): void {
  const { winnerFile: file, rule, rank, input } = day;
  if (file === null || (rank >= 6 && !/Pasc[07]|Pent01/.test(input.week))) return;
  if (matchesRule(rule, /nocomm1960/i)) return;
  const reading = { usualFile: /Tempora|C12/i, octave: PLAIN_OCTAVE, hasOctaveKey: true };
  insertEmbedded({ file, side, ruleLines: rule, ...reading }, day, insertion);
}

/** L'autre office de la concurrence, puis ses mémoires incluses (l. 353-455). */
function insertConcurrent(vespers: VespersOffice, insertion: Insertion): void {
  const { concurrent, day, nextInput } = vespers;
  if (concurrent === null) return;
  const { file, side, isImposed = false } = concurrent;
  const rule = isImposed ? parseRuleLines(null) : day.rule;
  const reading = { ...day, rule, input: side === 1 ? nextInput : day.input };
  const ruleLines = readOfficeString(file, reading.input)?.rule ?? parseRuleLines(null);
  if (isOfficeCommemorationComposed(file, reading, { memory: side, office: vespers.side })) {
    insertion.index += 1;
    const key = matchesRule(ruleLines, /infra Octavam Epi/i) ? EPIPHANY_OCTAVE_KEY : CONCURRENT_KEY;
    insertCommemoration(
      insertion,
      { id: identifyCommemoratedOffice(file), file, origin: 'commemorated-office', key },
      { origin: 'concurrent', side, ruleLines },
    );
  }
  const isEmbeddedRefused =
    (day.rank >= 6 && !/Pasc[07]|Nat0?6/.test(day.input.week)) ||
    matchesRule(day.rule, /no commemoratio/i) ||
    matchesRule(ruleLines, /nocomm1960/i);
  if (isEmbeddedRefused) return;
  const embedding = { usualFile: /Tempora/i, octave: PLAIN_OCTAVE, hasOctaveKey: false };
  insertEmbedded({ file, side, ruleLines, ...embedding }, day, insertion);
}

/** Un office empêché du lendemain ou du jour, puis ses mémoires incluses (l. 473-576). */
function insertCommemoratedOffice(
  file: FileId,
  origin: Extract<HourCommemorationOrigin, 'day' | 'next-day'>,
  { day, nextInput, side: office }: VespersOffice,
  insertion: Insertion,
): void {
  const side: VespersSide = origin === 'next-day' ? 1 : 3;
  const reading = { ...day, input: origin === 'next-day' ? nextInput : day.input };
  if (!isOfficeCommemorationComposed(file, reading, { memory: side, office })) return;
  // DO lit la clé, la règle et les mémoires incluses avec la semaine du jour civil, des deux côtés (l. 480).
  const ruleLines = readOfficeString(file, day.input)?.rule ?? parseRuleLines(null);
  insertion.index += 1;
  const key = computeOfficeKey(file, day, insertion.index);
  const id = identifyCommemoratedOffice(file);
  insertCommemoration(
    insertion,
    { id, file, origin: 'commemorated-office', key },
    { origin, side, ruleLines },
  );
  const isEmbeddedRefused =
    (day.rank >= 6 && !/Pasc[07]/.test(day.input.week)) ||
    matchesRule(day.rule, /no commemoratio/i) ||
    matchesRule(ruleLines, /nocomm1960/i);
  if (isEmbeddedRefused) return;
  const embedding = { usualFile: /Tempora/i, octave: OCTAVE, hasOctaveKey: true };
  insertEmbedded({ file, side, ruleLines, ...embedding }, day, insertion);
}

/** Rang le plus haut de DO (l. 259) : aucune mémoire. */
const HIGHEST_RANK = 7;

/**
 * Mémoires dites, et la règle qui les nomme. Si l'autre office de la concurrence n'y est pas, une étape le dit : la règle
 * qui a choisi l'office annonçait sa mémoire (31 mai 2051, sous « divinum-officium » : l. 259, 670-677).
 */
function noteSaid(
  { concurrent }: VespersOffice,
  said: HourCommemoration[],
  { recorder }: DecisionContext,
  decision: AppliedDecision | null = null,
): HourCommemoration[] {
  if (said.length > 0) {
    const parameters = { list: describeCommemorationIds(said) };
    recordStep(recorder, 'concurrence.vespers-memories', parameters, decision);
  }
  if (concurrent !== null && !said.some(({ origin }) => origin === 'concurrent')) {
    recordStep(recorder, 'concurrence.announced-memory-not-said', { file: concurrent.file });
  }
  return said;
}

/**
 * Vêpres d'un jour du rang le plus haut : la mémoire du lendemain se dit-elle (`concurrentUnderHighestRank`) ? DO la
 * retient dans la concurrence, puis n'en dit aucune (l. 259). Aux Ires Vêpres, l'autre office est celui du jour : la
 * question ne se pose pas. Règles : CR n. 105, 108b, 111a (à vérifier).
 */
function listUnderHighestRank(vespers: VespersOffice, decisions: DecisionContext): HourCommemoration[] {
  const { side, concurrent } = vespers;
  if (side === 1 || concurrent === null) return noteSaid(vespers, [], decisions);
  const insertion = createInsertion();
  insertConcurrent(vespers, insertion);
  const following = listInsertedCommemorations(insertion);
  if (following.length === 0) return noteSaid(vespers, [], decisions);
  const { value: said, decision } = decideWithTrace<'concurrentUnderHighestRank', HourCommemoration[]>(
    'concurrentUnderHighestRank',
    { do: () => [], 'commemorate-following-day': () => following },
    decisions,
    (list) => (list.length === 0 ? 'aucune mémoire' : `mémoire : ${describeCommemorationIds(list)}`),
  );
  if (said.length > 0) return noteSaid(vespers, said, decisions, decision);
  const parameters = { file: concurrent.file };
  recordStep(decisions.recorder, 'concurrence.no-memory-under-highest-rank', parameters, decision);
  return said;
}

/**
 * Mémoires des Vêpres, dans l'ordre où elles sont dites, avec la source de chacune.
 * @param vespers Office des Vêpres, après la préséance.
 * @param decisions Réglages et carnet (les mêmes que ceux de l'heure).
 */
export function listVespersCommemorations(
  vespers: VespersOffice,
  decisions: DecisionContext,
): HourCommemoration[] {
  const { day, temporal } = vespers;
  if (matchesRule(day.rule, /omit .*? commemoratio/i)) return noteSaid(vespers, [], decisions);
  if (day.rank >= HIGHEST_RANK) return listUnderHighestRank(vespers, decisions);
  const insertion = createInsertion();
  insertWinnerEmbedded(vespers, insertion);
  insertConcurrent(vespers, insertion);
  for (const file of vespers.nextDayMemories) insertCommemoratedOffice(file, 'next-day', vespers, insertion);
  for (const file of vespers.dayMemories) insertCommemoratedOffice(file, 'day', vespers, insertion);
  return noteSaid(vespers, selectInsertedCommemorations(insertion, { day, temporal, decisions }), decisions);
}
