// Office d'une heure, d'après horascommon.pl de Divinum Officium (`precedence`, l. 1682-1989, rubriques de 1960)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * `computeHourOffice` : quel office, à quelle heure, de quel côté (phase 5, lot L6 ; ADR 0010, section 5.2 ;
 * `docs/office.md`, sections 2 et 3).
 *
 * - De Matines à None : l'office du jour. À Laudes, le calcul est celui de la phase 2.
 * - À Vêpres et à Complies : le lendemain vu de la veille, le jour à ses secondes Vêpres, puis la concurrence.
 *
 * La préséance (l. 1682-1989) passe une seule fois, sur l'office choisi, avec le jour et la férie **civils**.
 *
 * Laissé au lot L7, dont la place est prête : mémoires de Laudes et de Vêpres (`commemorations` vaut `null`), points
 * de décision de la concurrence. La semaine, la semaine du mois, le temps et la couleur sont remplis, mais L7 les
 * vérifie face à DO.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { computeOfficeMonthWeek, readOfficeString } from '../calendar/office-string.ts';
import { computeOfficeColor } from '../color/liturgical-color.ts';
import { computeDayOfWeek, type CivilDate } from '../dates/civil-date.ts';
import { computeLiturgicalSeason } from '../dates/liturgical-season.ts';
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
import { computeNextDayMonthWeek, isEveningHour, resolveCommuneFile } from '../office/texts/office-day.ts';
import type { ConcurrentOffice, HourOffice, HourRuleSet, OfficeHour } from '../office/office-types.ts';
import { describeSide, type OccurrenceInput } from '../precedence/occurrence-state.ts';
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
import { resolveConcurrence, type ConcurrenceResult } from './concurrence.ts';
import { computeLaudsScheme } from './lauds-scheme.ts';
import { viewOffice, type OfficeView } from './office-view.ts';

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
  readonly concurrent: Omit<ConcurrentOffice, 'isCommemoratedAtVespers'> | null;
};

/** Office de Matines à None. À Laudes, aucun moment : le calcul de la phase 2, tel quel. */
function chooseDayOffice(
  date: CivilDate,
  hour: OfficeHour,
  data: CalendarData,
  decisions: DecisionContext,
): ChosenOffice {
  const moment = hour === 'lauds' ? undefined : ({ kind: 'day-hour' } as const);
  const view = viewOffice(date, { data, decisions, moment, isMatins: hour === 'matins' });
  return {
    view,
    side: 2,
    civilInput: view.input,
    retained: view.memory.retained,
    memoryTitle: view.memoryTitle,
    scriptureFile: view.scriptureFile,
    concurrent: null,
  };
}

/** Autre office de la concurrence, s'il est commémoré. */
function describeConcurrent(
  result: ConcurrenceResult,
  next: OfficeView,
  sameDay: OfficeView,
): ChosenOffice['concurrent'] {
  if (result.commemorated === null) return null;
  const isNext = result.commemorated === 'next';
  const { file, value } = (isNext ? next : sameDay).winning;
  return file === null ? null : { file, side: isNext ? 1 : 3, rank: value };
}

/** Office de Vêpres et de Complies : deux passes, puis la concurrence (`hc` l. 919-1440). */
function chooseEveningOffice(
  date: CivilDate,
  hour: OfficeHour,
  data: CalendarData,
  decisions: DecisionContext,
): ChosenOffice {
  const { recorder } = decisions;
  const nextDate = computeNextDay(date);
  recordStep(recorder, 'concurrence.next-day', {});
  const next = viewOffice(nextDate, { data, decisions, moment: { kind: 'eve', civilDate: date } });
  recordStep(recorder, 'concurrence.same-day', {});
  const sameDay = viewOffice(date, { data, decisions, moment: { kind: 'second-vespers' } });
  const result = resolveConcurrence({ next, sameDay, dayOfWeek: computeDayOfWeek(date) });
  const isNext = result.said === 'next';
  return {
    view: isNext ? next : sameDay,
    side: isNext ? 1 : 3,
    civilInput: sameDay.input,
    retained: result.retained?.file ?? null,
    memoryTitle: hour === 'compline' ? '' : result.memoryTitle,
    scriptureFile: sameDay.scriptureFile,
    concurrent: describeConcurrent(result, next, sameDay),
  };
}

/** Ce que la préséance laisse de la mémoire et de l'Écriture. */
type KeptMemory = Pick<ChosenOffice, 'retained' | 'memoryTitle' | 'scriptureFile'>;

/** Règle d'un fichier, lue le jour civil (`officestring` sans `$flag`), ou `null` sans fichier. */
function readFileRule(file: FileId | null, input: OccurrenceInput): RuleLines | null {
  if (file === null) return null;
  return readOfficeString(file, input)?.rule ?? parseRuleLines(null);
}

/** Retraits de la préséance (l. 1788-1820), notés. « Tempora none » ôte aussi l'Écriture courante. */
function applyRemovals(chosen: ChosenOffice, subject: PrecedenceSubject, rule: RuleLines): KeptMemory {
  const { retained, memoryTitle, scriptureFile, civilInput } = chosen;
  const removal = findCommemorationRemoval(subject, rule, civilInput);
  const retainedRule = readFileRule(retained, civilInput) ?? parseRuleLines(null);
  const ruleId = removal.ruleId ?? findRetainedRemoval(retained, retainedRule, rule, civilInput.dayOfWeek);
  if (ruleId === null) return { retained, memoryTitle, scriptureFile };
  const parameters = { file: describeSide(subject.winning) };
  recordStep(civilInput.decisions.recorder, ruleId, parameters, removal.decision);
  return {
    retained: null,
    memoryTitle: '',
    scriptureFile: ruleId === 'precedence.tempora-none' ? null : scriptureFile,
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

/** Le 28 décembre un dimanche, « no Te Deum » ne vaut pas (l. 1761-1763). */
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

/** Les cinq [Rule] de l'heure (l. 1757-1875). */
function readRuleLines(settled: SettledOffice, chosen: ChosenOffice): HourRuleSet<RuleLines> {
  const { civilInput, view } = chosen;
  const { commune, rankLine, kept } = settled;
  const files = { hasFile: (_domain: string, file: FileId) => isLatinFile(civilInput.data, 'horas', file) };
  const communeFile =
    commune === null ? null : resolveCommuneFile(commune, /Pasc/.test(view.week), files).file;
  const communeRule = readFileRule(communeFile, civilInput);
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

/** Mémoires de l'heure. L'office commémoré a le côté dont DO ouvre son fichier (`$tvesp`, l. 1805). */
function describeMemory({ concurrent }: ChosenOffice, kept: KeptMemory, hour: OfficeHour): HourMemory {
  const { retained, memoryTitle, scriptureFile } = kept;
  return {
    commemorated: retained === null ? null : { file: retained, side: isEveningHour(hour) ? 3 : 2 },
    commemorationTitle: memoryTitle,
    concurrent:
      concurrent === null ? null : { ...concurrent, isCommemoratedAtVespers: retained === concurrent.file },
    commemorations: hour === 'lauds' || hour === 'vespers' ? null : [],
    scriptureFile,
  };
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
  const choose = isEveningHour(hour) ? chooseEveningOffice : chooseDayOffice;
  const chosen = choose(date, hour, data, decisions);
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
    monthWeek: side === 1 ? computeNextDayMonthWeek(date) : computeOfficeMonthWeek(date),
    season: computeLiturgicalSeason(view.date),
    color,
    laudsScheme: chooseLaudsScheme(settled, chosen),
    ...describeMemory(chosen, settled.kept, hour),
    ruleLines: readRuleLines(settled, chosen),
    explanation: { steps: listRecordedSteps(recorder), decisions: listAppliedDecisions(recorder) },
  };
}
