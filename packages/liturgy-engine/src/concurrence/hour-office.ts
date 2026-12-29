// Office d'une heure, d'après horascommon.pl de Divinum Officium (`precedence`, l. 1682-1989, rubriques de 1960)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * `computeHourOffice` : quel office, à quelle heure, de quel côté, avec quelles mémoires (phase 5, lots L6 et L7 ; ADR
 * 0010, section 5.2 ; `docs/office.md`, sections 2 et 3).
 *
 * - De Matines à None : l'office du jour. À Laudes, le calcul est celui de la phase 2.
 * - À Vêpres et à Complies : le lendemain vu de la veille, le jour à ses secondes Vêpres, puis la concurrence et les
 *   filtres des mémoires (`memory-filters.ts`).
 *
 * La préséance (l. 1682-1989) passe une seule fois, sur l'office choisi, avec le jour et la férie **civils**.
 *
 * Les mémoires sont dites à Laudes et à Vêpres (`src/commemorations/`). À Complies, celles des Vêpres sont calculées
 * pour `concurrent.isCommemoratedAtVespers`, mais aucune ne s'y dit.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import type { HourReading } from '../calendar/calendar-candidates.ts';
import { computeOfficeMonthWeek, readOfficeString } from '../calendar/office-string.ts';
import { computeOfficeColor } from '../color/liturgical-color.ts';
import { computeDayOfWeek, type CivilDate } from '../dates/civil-date.ts';
import { computeLiturgicalSeason } from '../dates/liturgical-season.ts';
import type { CommemorationDay } from '../commemorations/commemoration-sources.ts';
import { listLaudesCommemorations } from '../commemorations/laudes-commemorations.ts';
import {
  listVespersCommemorations,
  type VespersOffice,
  type VespersSide,
} from '../commemorations/vespers-commemorations.ts';
import { computeNextDay } from '../calendar/next-day-week.ts';
import { isLatinFile } from '../data/domain-fallback.ts';
import type { RankLine } from '../data/rank-line.ts';
import { parseRuleLines, type RuleLines } from '../data/rule-lines.ts';
import {
  createExplanationRecorder,
  listAppliedDecisions,
  listRecordedSteps,
  recordStep,
} from '../explanation/explanation-step.ts';
import { isEveningHour, resolveCommuneFile } from '../office/texts/office-day.ts';
import type { HourCommemoration, HourOffice, HourRuleSet, OfficeHour } from '../office/office-types.ts';
import { describeSide, readSideTitle, type OccurrenceInput } from '../precedence/occurrence-state.ts';
import {
  applySaturdayCommune,
  findCommemorationRemoval,
  findRetainedRemoval,
  readCommuneReference,
  readWinnerRule,
  type CommuneReference,
  type PrecedenceSubject,
} from '../precedence/precedence.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import type { EngineSettings } from '../settings.ts';
import type { ConcurrenceResult } from './comparison.ts';
import { resolveConcurrence } from './concurrence.ts';
import { computeLaudsScheme } from './lauds-scheme.ts';
import { filterEveningMemories, type FilteredMemories } from './memory-filters.ts';
import { decideEveningMonthWeek, decideMonthWeekReading } from './month-week-decisions.ts';
import { viewOffice, type OfficeView } from './office-view.ts';

/** Ce que le soir a de plus : lecture du lendemain, temporal des deux jours. */
type EveningReading = {
  /** Contexte du jour civil, qui lit la semaine du mois du lendemain (`$flag` d'`officestring`). */
  readonly nextInput: OccurrenceInput;
  readonly side: VespersSide;
  readonly concurrent: (NonNullable<VespersOffice['concurrent']> & { readonly rank: number }) | null;
  readonly temporalFile: FileId | null;
  readonly nextTemporalFile: FileId | null;
};

/** Office retenu pour l'heure, avant la préséance. */
type ChosenOffice = {
  readonly view: OfficeView;
  readonly side: HourOffice['side'];
  /**
   * Contexte du jour civil : DO y lit le commun, l'Écriture et l'office commémoré (`officestring` sans `$flag`), même
   * si l'office est celui du lendemain.
   */
  readonly civilInput: OccurrenceInput;
  /** Mémoire retenue (`$commemoratio`), et son texte. */
  readonly retained: FileId | null;
  readonly memoryTitle: string;
  readonly scriptureFile: FileId | null;
  /** Mémoires empêchées, filtrées le soir (`@commemoentries`, `@ccommemoentries`). */
  readonly memories: FilteredMemories;
  /** `null` de Matines à None. */
  readonly evening: EveningReading | null;
};

/** Ce que chaque passe lit : instantané, réglages et carnet, semaines du mois. */
type ReadingContext = Pick<HourReading, 'monthWeekReading'> & {
  readonly data: CalendarData;
  readonly decisions: DecisionContext;
};

/** Office de Matines à None. À Laudes, aucun moment : le calcul de la phase 2, tel quel. */
function chooseDayOffice(date: CivilDate, hour: OfficeHour, context: ReadingContext): ChosenOffice {
  const moment = hour === 'lauds' ? undefined : ({ kind: 'day-hour' } as const);
  const view = viewOffice(date, { ...context, moment, isMatins: hour === 'matins' });
  return {
    view,
    side: 2,
    civilInput: view.input,
    retained: view.memory.retained,
    memoryTitle: view.memoryTitle,
    scriptureFile: view.scriptureFile,
    memories: { dayMemories: view.memory.entries, nextDayMemories: [] },
    evening: null,
  };
}

/** Autre office de la concurrence, s'il est commémoré. */
function describeConcurrent(
  result: ConcurrenceResult,
  next: OfficeView,
  sameDay: OfficeView,
): EveningReading['concurrent'] {
  if (result.commemorated === null) return null;
  const isNext = result.commemorated === 'next';
  const { file, value } = (isNext ? next : sameDay).winning;
  const { isMemoryImposed: isImposed = false } = result;
  return file === null ? null : { file, side: isNext ? 1 : 3, rank: value, isImposed };
}

/** Les deux offices du soir, comparés. */
type EveningComparison = {
  readonly next: OfficeView;
  readonly sameDay: OfficeView;
  readonly result: ConcurrenceResult;
  /** Contexte du jour civil, avec la semaine du mois du lendemain. */
  readonly nextInput: OccurrenceInput;
};

/** Mémoires des deux jours, après les filtres (`hc` l. 1444-1581). */
function filterMemories({ next, sameDay, result, nextInput }: EveningComparison): FilteredMemories {
  const { winning } = result.said === 'next' ? next : sameDay;
  return filterEveningMemories({
    said: result.said,
    rank: winning.value,
    title: readSideTitle(winning),
    temporal: result.dayTemporal,
    dayMemories: result.dayMemories,
    nextDayMemories: result.nextDayMemories,
    dayInput: sameDay.input,
    nextInput,
  });
}

/** Office de Vêpres et de Complies : deux passes, puis la concurrence (`hc` l. 919-1440). */
function chooseEveningOffice(date: CivilDate, hour: OfficeHour, context: ReadingContext): ChosenOffice {
  const { recorder } = context.decisions;
  const nextDate = computeNextDay(date);
  recordStep(recorder, 'concurrence.next-day', {});
  const next = viewOffice(nextDate, { ...context, moment: { kind: 'eve', civilDate: date } });
  recordStep(recorder, 'concurrence.same-day', {});
  const sameDay = viewOffice(date, { ...context, moment: { kind: 'second-vespers' } });
  const result = resolveConcurrence({ next, sameDay, dayOfWeek: computeDayOfWeek(date) });
  const side = result.said === 'next' ? 1 : 3;
  const nextInput = { ...sameDay.input, date: nextDate, moment: next.input.moment };
  return {
    view: result.said === 'next' ? next : sameDay,
    side,
    civilInput: sameDay.input,
    retained: result.retained?.file ?? null,
    memoryTitle: hour === 'compline' ? '' : result.memoryTitle,
    scriptureFile: sameDay.scriptureFile,
    memories: filterMemories({ next, sameDay, result, nextInput }),
    evening: {
      nextInput,
      side,
      concurrent: describeConcurrent(result, next, sameDay),
      temporalFile: sameDay.candidates.temporal.file,
      nextTemporalFile: next.candidates.temporal.file,
    },
  };
}

/** Ce que la préséance laisse des mémoires et de l'Écriture. */
type KeptMemory = Pick<ChosenOffice, 'retained' | 'memoryTitle' | 'scriptureFile' | 'memories'>;

/** Règle d'un fichier, lue le jour civil (`officestring` sans `$flag`), ou `null` sans fichier. */
function readFileRule(file: FileId | null, input: OccurrenceInput): RuleLines | null {
  if (file === null) return null;
  return readOfficeString(file, input)?.rule ?? parseRuleLines(null);
}

/**
 * Retraits de la préséance (l. 1789-1820), notés. « Tempora none » ôte aussi l'Écriture courante. Ils vident la liste du
 * jour, jamais celle du lendemain, ni l'autre office de la concurrence.
 */
function applyRemovals(chosen: ChosenOffice, subject: PrecedenceSubject, rule: RuleLines): KeptMemory {
  const { retained, memoryTitle, scriptureFile, memories, civilInput } = chosen;
  const removal = findCommemorationRemoval(subject, rule, civilInput);
  const retainedRule = readFileRule(retained, civilInput) ?? parseRuleLines(null);
  const ruleId = removal.ruleId ?? findRetainedRemoval(retained, retainedRule, rule, civilInput.dayOfWeek);
  if (ruleId === null) return { retained, memoryTitle, scriptureFile, memories };
  const parameters = { file: describeSide(subject.winning) };
  recordStep(civilInput.decisions.recorder, ruleId, parameters, removal.decision);
  return {
    retained: null,
    memoryTitle: '',
    scriptureFile: ruleId === 'precedence.tempora-none' ? null : scriptureFile,
    memories: { ...memories, dayMemories: [] },
  };
}

/** Office de l'heure après la préséance : règle, ligne de rang, commun. */
type SettledOffice = {
  readonly file: FileId;
  readonly rule: RuleLines;
  readonly rankLine: RankLine | null;
  readonly commune: CommuneReference | null;
  readonly kept: KeptMemory;
};

/** Le 28 décembre un dimanche, « no Te Deum » ne vaut pas (l. 1780-1782). */
function readOfficeRuleLines(subject: PrecedenceSubject, chosen: ChosenOffice): RuleLines {
  const rule = readWinnerRule(subject, chosen.view.input);
  const isSunday = chosen.civilInput.dayOfWeek === 0;
  if (!/12-28/.test(subject.winning.file ?? '') || !isSunday) return rule;
  return parseRuleLines(rule.text.replace(/no Te Deum/, ''));
}

/** Préséance de l'office choisi (l. 1682-1880). */
function settleOffice(chosen: ChosenOffice): SettledOffice {
  const { view } = chosen;
  const { winning, origin, occurrence } = view;
  if (winning.file === null) throw new Error('Aucun office pour cette heure');
  const hasMemory = occurrence.state.commemorations.length > 0 || occurrence.losing.value > 0;
  const subject: PrecedenceSubject = { origin, winning, hasMemory };
  const rule = readOfficeRuleLines(subject, chosen);
  const commune = readCommuneReference(winning.rank?.commune ?? null);
  const kept = applyRemovals(chosen, subject, rule);
  const settled = { file: winning.file, commune, kept };
  if (commune !== null && /C10/.test(commune.name)) {
    return { ...settled, ...applySaturdayCommune(rule, view.input) };
  }
  return { ...settled, rule, rankLine: winning.rank };
}

/**
 * Titre de l'office (`$dayname[1]`, l. 518 et 649) : le temporal y met une tabulation avant le rang ancien.
 */
function describeTitle({ winning, origin }: OfficeView): string {
  if (winning.rank === null) return '';
  const { title, oldRank } = winning.rank;
  return `${title}${origin === 'temporal' ? '\t' : ' '}${oldRank}`;
}

/** Fichier du commun de l'office, forme pascale comprise, ou `null`. */
function findCommuneFile({ commune }: SettledOffice, { civilInput, view }: ChosenOffice): FileId | null {
  if (commune === null) return null;
  const files = { hasFile: (_domain: string, file: FileId) => isLatinFile(civilInput.data, 'horas', file) };
  return resolveCommuneFile(commune, /Pasc/.test(view.week), files).file;
}

/** Les cinq [Rule] de l'heure (l. 1757-1875). */
function readRuleLines(settled: SettledOffice, chosen: ChosenOffice): HourRuleSet<RuleLines> {
  const { civilInput } = chosen;
  const { rankLine, kept } = settled;
  const communeRule = readFileRule(findCommuneFile(settled, chosen), civilInput);
  return {
    office: settled.rule,
    commune: communeRule,
    exCommune: /;;ex\s/.test(rankLine?.line ?? '') ? communeRule : null,
    commemoration: readFileRule(kept.retained, civilInput),
    scripture: readFileRule(kept.scriptureFile, civilInput),
  };
}

/** Mémoires et Écriture de l'heure, telles que `HourOffice` les donne. */
type HourMemory = Pick<
  HourOffice,
  'commemorated' | 'commemorationTitle' | 'concurrent' | 'commemorations' | 'scriptureFile'
>;

/** Jour de l'office, tel que le lisent les mémoires (`$winner`, `$rank`, `$rule`, `$dayname`). */
function describeCommemorationDay(settled: SettledOffice, chosen: ChosenOffice): CommemorationDay {
  const { civilInput, view } = chosen;
  return {
    input: { ...civilInput, week: view.week },
    winnerFile: settled.file,
    winnerRank: settled.rankLine,
    rank: view.winning.value,
    rule: settled.rule,
    isFeriaDayName: /Feria/i.test(describeTitle(view)),
  };
}

/** Mémoires de Laudes, ou des Vêpres du soir où l'on est ; aucune à une autre heure du jour. */
function listCommemorations(
  settled: SettledOffice,
  chosen: ChosenOffice,
  hour: OfficeHour,
): readonly HourCommemoration[] {
  const { evening, view } = chosen;
  const { dayMemories, nextDayMemories } = settled.kept.memories;
  const { temporal } = view.memory;
  const { decisions } = chosen.civilInput;
  const day = describeCommemorationDay(settled, chosen);
  if (evening === null) {
    return hour === 'lauds'
      ? listLaudesCommemorations({ day, memories: dayMemories, temporal }, decisions)
      : [];
  }
  const { side, concurrent } = evening;
  const nextInput = { ...evening.nextInput, week: view.week };
  const vespers = { day, nextInput, side, concurrent, nextDayMemories, dayMemories, temporal };
  return listVespersCommemorations(vespers, decisions);
}

/** Autre office de la concurrence, tel que `HourOffice` le donne, ou `null`. */
function describeConcurrentOffice(
  { evening }: ChosenOffice,
  said: readonly HourCommemoration[],
): HourOffice['concurrent'] {
  if (evening === null || evening.concurrent === null) return null;
  const { file, side, rank } = evening.concurrent;
  return { file, side, rank, isCommemoratedAtVespers: said.some((item) => item.origin === 'concurrent') };
}

/** Mémoires de l'heure. L'office commémoré a le côté dont DO ouvre son fichier (`$tvesp`, l. 1805). */
function describeMemory(settled: SettledOffice, chosen: ChosenOffice, hour: OfficeHour): HourMemory {
  const { retained, memoryTitle, scriptureFile } = settled.kept;
  const said = listCommemorations(settled, chosen, hour);
  return {
    commemorated: retained === null ? null : { file: retained, side: isEveningHour(hour) ? 3 : 2 },
    commemorationTitle: memoryTitle,
    concurrent: describeConcurrentOffice(chosen, said),
    commemorations: hour === 'compline' ? [] : said,
    scriptureFile,
  };
}

/** Semaine du mois de l'heure (`$monthday`) : celle du jour ; le soir, d'après les offices que DO lit. */
function computeHourMonthWeek(settled: SettledOffice, chosen: ChosenOffice): string | null {
  const { evening, civilInput } = chosen;
  const { date, monthWeekReading: reading, decisions } = civilInput;
  if (evening === null) return computeOfficeMonthWeek(date, reading);
  const { retained, scriptureFile, memories } = settled.kept;
  const readings = {
    scriptureFile,
    communeFile: findCommuneFile(settled, chosen),
    retained,
    isRetainedNextDay: evening.concurrent?.side === 1,
    winnerFile: settled.file,
    isNextDay: evening.side === 1,
    ...memories,
    temporalFile: evening.temporalFile,
    nextTemporalFile: evening.nextTemporalFile,
  };
  return decideEveningMonthWeek({ date, reading, readings }, decisions);
}

/** Semaine du mois de l'heure, et la lecture dont elle vient : ses textes s'ouvrent avec la même. */
function describeMonthWeek(
  settled: SettledOffice,
  chosen: ChosenOffice,
): Pick<HourOffice, 'monthWeek' | 'monthWeekReading'> {
  const { monthWeekReading } = chosen.civilInput;
  return { monthWeek: computeHourMonthWeek(settled, chosen), monthWeekReading };
}

/** Schéma de Laudes de l'office choisi. */
function chooseLaudsScheme(settled: SettledOffice, chosen: ChosenOffice): HourOffice['laudsScheme'] {
  const { civilInput, view } = chosen;
  const { retained, scriptureFile } = settled.kept;
  const readLine = (file: FileId | null) =>
    file === null ? '' : (readOfficeString(file, civilInput)?.rank?.line ?? '');
  return computeLaudsScheme({
    date: civilInput.date,
    dayOfWeek: civilInput.dayOfWeek,
    week: view.week,
    file: settled.file,
    rule: settled.rule,
    rankLine: settled.rankLine?.line ?? '',
    otherRankLines: [readLine(retained), readLine(scriptureFile)],
  });
}

/**
 * Office d'une heure : qui est célébré, de quel côté, avec quelles règles. Règles : CR n. 13, 27, 34, 37, 103-105,
 * 108-112 (à vérifier), notées dans `explanation`, avec les décisions du registre des **deux** jours le soir.
 * @param date Jour civil, accepté (1583 à 4099).
 * @param hour Heure.
 * @param data Instantané du calendrier.
 * @param settings Politique et options imposées.
 * @throws RangeError si la date n'est pas acceptée, ou le soir du 31 décembre 4099 (pas de lendemain).
 */
export function computeHourOffice(
  date: CivilDate,
  hour: OfficeHour,
  data: CalendarData,
  settings: EngineSettings,
): HourOffice {
  const recorder = createExplanationRecorder();
  const decisions: DecisionContext = { settings, recorder };
  const monthWeekReading = decideMonthWeekReading(date, isEveningHour(hour), decisions);
  const choose = isEveningHour(hour) ? chooseEveningOffice : chooseDayOffice;
  const chosen = choose(date, hour, { data, decisions, monthWeekReading });
  const settled = settleOffice(chosen);
  const { view, side } = chosen;
  const { file, rule, commune } = settled;
  const color = computeOfficeColor(
    { candidates: view.candidates, precedence: { winnerFile: file, commune, rule } },
    decisions,
  );
  return {
    kind: 'day',
    date,
    dayOfWeek: chosen.civilInput.dayOfWeek,
    hour,
    side,
    officeDate: view.date,
    origin: view.origin,
    file,
    rank: view.winning.value,
    title: describeTitle(view),
    commune,
    week: view.week,
    ...describeMonthWeek(settled, chosen),
    season: computeLiturgicalSeason(view.date),
    color,
    laudsScheme: chooseLaudsScheme(settled, chosen),
    ...describeMemory(settled, chosen, hour),
    ruleLines: readRuleLines(settled, chosen),
    explanation: { steps: listRecordedSteps(recorder), decisions: listAppliedDecisions(recorder) },
  };
}
