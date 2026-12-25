/**
 * Rendu en texte de `liturgy-cli hour` (ADR 0010, lot L17) : l'heure, ce qui lui manque, l'office choisi (côté, jour,
 * office concurrent, temps, semaine, couleur, mémoires), les réglages ; puis chaque partie dans l'ordre où elle se dit
 * (`render-hour-parts.ts`), les décisions non décidées dont les options divergent, et l'explication avec `--explain`.
 *
 * Une heure incomplète se dit dès la deuxième ligne. Rien ici ne sait quelles heures sont entières : tout vient de
 * l'heure rendue par le moteur (`assessHourCompleteness`).
 */
import type { CalendarData } from '@vigilia/content-reader';
import {
  computeDayOfWeek,
  computeNextDay,
  describeColorAssignment,
  describeLiturgicalSeason,
  type CivilDate,
  type ComposedHour,
  type ConcurrentOffice,
  type EngineSettings,
  type HourCommemoration,
  type HourOffice,
  type HourOfficeBase,
  type LittleOffice,
  type OfficeHour,
  type OfficeSide,
} from '@vigilia/liturgy-engine';
import { assessHourCompleteness } from './hour-completeness.ts';
import {
  describeCodeNumbers,
  describeCommemoration,
  describeComparison,
  describeOffice,
  describeSettings,
  formatFrenchDate,
  readOfficeTitle,
} from './render-common.ts';
import { renderDecisionBlocks, renderExplanation } from './render-explanation.ts';
import { describePartName, renderHourPart, TOOL_LINE_MARK } from './render-hour-parts.ts';

/** Ce que rend `hour`. */
export type HourRenderInput = {
  readonly hour: ComposedHour;
  /** Instantané du calendrier (titres de l'office concurrent et des mémoires). */
  readonly data: CalendarData;
  readonly settings: EngineSettings;
  readonly isPriest: boolean;
  readonly explain: boolean;
  readonly structure: boolean;
};

/** Nom français de chaque heure. */
const HOUR_LABELS: Readonly<Record<OfficeHour, string>> = {
  matins: 'Matines',
  lauds: 'Laudes',
  prime: 'Prime',
  terce: 'Tierce',
  sext: 'Sexte',
  none: 'None',
  vespers: 'Vêpres',
  compline: 'Complies',
};

/** Sens de chaque côté de l'office (`OfficeSide`). */
const SIDE_LABELS: Readonly<Record<OfficeSide, string>> = {
  1: 'premières Vêpres, et Complies qui les suivent',
  2: 'de Matines à None',
  3: 'secondes Vêpres, et Complies qui les suivent',
};

/** « 1 partie », « 3 parties ». */
const count = (total: number, noun: string) => `${total} ${noun}${total > 1 ? 's' : ''}`;

/** Ligne d'une heure dont le moteur n'a pas calculé les mémoires. */
const UNKNOWN_COMMEMORATIONS_LINE =
  "HEURE INCOMPLÈTE : mémoires que le moteur n'a pas encore calculées ; s'il y en a, aucune n'est dite.";

/** Lignes de ce qui manque à l'heure, ou la ligne qui la dit entière. */
function describeCompleteness(hour: ComposedHour): string[] {
  const { isComplete, unassembledParts, areCommemorationsComputed, absentTexts } =
    assessHourCompleteness(hour);
  const total = count(hour.parts.length, 'partie');
  if (isComplete) return [`Composition : heure entière (${total}).`];
  if (hour.parts.length === 0) return ["HEURE INCOMPLÈTE : le moteur n'a rendu aucune partie."];
  const lines: string[] = [];
  if (unassembledParts.length > 0) {
    const names = unassembledParts.map(describePartName).join(' ; ');
    const missing = `${unassembledParts.length} sur ${hour.parts.length}`;
    lines.push(`HEURE INCOMPLÈTE : parties que le moteur ne compose pas encore (${missing}) : ${names}.`);
  }
  if (!areCommemorationsComputed) lines.push(UNKNOWN_COMMEMORATIONS_LINE);
  if (absentTexts.length > 0) {
    const names = absentTexts.map(({ file, section }) => `${file} [${section}]`).join(' ; ');
    lines.push(`HEURE INCOMPLÈTE : textes absents de la base (${absentTexts.length}) : ${names}.`);
  }
  return lines;
}

/** Jour dont un office du soir est l'office : le lendemain pour les premières Vêpres. */
const readSideDate = (date: CivilDate, side: OfficeSide): CivilDate =>
  side === 1 ? computeNextDay(date) : date;

/**
 * Mémoire de l'office concurrent. La concurrence la retient, mais les Vêpres peuvent encore la perdre (24 juin 2038 ;
 * `docs/office.md`, 3.5). Seules des Vêpres dont les mémoires sont calculées l'affirment ; ailleurs, la ligne y renvoie.
 */
function describeConcurrentMemory(
  { isCommemoratedAtVespers }: ConcurrentOffice,
  { hour, commemorations }: HourOffice,
): string {
  if (!isCommemoratedAtVespers) return 'sans mémoire à Vêpres';
  if (hour === 'vespers' && commemorations !== null) return 'en mémoire à Vêpres';
  return 'mémoire retenue par la concurrence ; dite ou non : voir « Mémoires » à Vêpres';
}

/** Office sur lequel celui de l'heure l'emporte le soir, avec son côté et sa mémoire. */
function describeConcurrentOffice(office: HourOffice, data: CalendarData): string {
  const { concurrent, date } = office;
  if (concurrent === null) return 'aucun';
  const { file, side } = concurrent;
  const title = readOfficeTitle(data, 'horas', file, readSideDate(date, side));
  return `${describeOffice(file, title)}, côté ${side}, ${describeConcurrentMemory(concurrent, office)}`;
}

/**
 * Mémoires d'une heure, avec leur côté. `null` n'est jamais « aucune » : le moteur ne les a pas calculées.
 * @param items Mémoires de l'heure.
 * @param data Instantané du calendrier.
 * @param date Jour civil de l'heure.
 */
export function describeHourCommemorations(
  items: readonly Pick<HourCommemoration, 'id' | 'file' | 'side'>[] | null,
  data: CalendarData,
  date: CivilDate,
): string {
  if (items === null) return 'pas encore calculées par le moteur à cette heure';
  if (items.length === 0) return 'aucune';
  const describe = (item: (typeof items)[number]) =>
    `${describeCommemoration(item, data, 'horas', readSideDate(date, item.side))}, côté ${item.side}`;
  return items.map(describe).join(' ; ');
}

/** Lignes que toute heure a : côté, semaine, commun. */
const describeSide = ({ side }: HourOfficeBase) => `Côté : ${side} (${SIDE_LABELS[side]})`;
const describeCommune = ({ commune }: HourOfficeBase) =>
  `Commun : ${commune === null ? 'aucun' : `${commune.type} ${commune.name}`}`;

/** Lignes de l'office du jour. */
function describeDayOffice(office: HourOffice, data: CalendarData): string[] {
  const { officeDate, monthWeek, season, color, scriptureFile } = office;
  // Un titre du temporal sépare le titre et le rang par une tabulation.
  const title = office.title.replace(/\s+/gu, ' ').trim();
  const month = monthWeek === null ? '' : ` ; semaine du mois : ${monthWeek}`;
  return [
    `Office de l'heure : ${describeOffice(office.file, title === '' ? null : title)}`,
    `Jour de l'office : ${formatFrenchDate(officeDate, computeDayOfWeek(officeDate))}`,
    describeSide(office),
    `Office concurrent : ${describeConcurrentOffice(office, data)}`,
    `Temps liturgique : ${describeLiturgicalSeason(season)}`,
    `Semaine : ${office.week}${month}`,
    `Couleur de l'office : ${color === null ? 'aucune règle' : describeColorAssignment(color)}`,
    describeCommune(office),
    ...(scriptureFile === null ? [] : [`Écriture courante : ${scriptureFile}`]),
    `Mémoires : ${describeHourCommemorations(office.commemorations, data, office.date)}`,
  ];
}

/** Lignes du Petit Office : il n'a ni concurrence, ni mémoire, ni couleur du jour. */
function describeLittleOffice(office: LittleOffice): string[] {
  return [
    `Office de l'heure : Petit Office de la Sainte Vierge (${office.file})`,
    describeSide(office),
    `Semaine : ${office.week}`,
    describeCommune(office),
  ];
}

/** En-tête : l'heure, ce qui lui manque, l'office, le récitant, les réglages. */
function renderHeader({ hour, data, settings, isPriest }: HourRenderInput): string[] {
  const { office } = hour;
  const reciter = isPriest ? 'prêtre ou diacre (--priest)' : 'ni prêtre ni diacre (par défaut)';
  return [
    `Heure : ${HOUR_LABELS[office.hour]} (${office.hour}), ${formatFrenchDate(office.date, office.dayOfWeek)}`,
    ...describeCompleteness(hour),
    ...(office.kind === 'day' ? describeDayOffice(office, data) : describeLittleOffice(office)),
    `Récitant : ${reciter}`,
    ...describeSettings(settings),
    ...describeComparison(office.date),
  ];
}

/**
 * Texte de `hour`.
 * @param input Heure composée, réglages et options du rendu.
 * @returns Lignes, sans saut de ligne final.
 */
export function renderHour(input: HourRenderInput): string[] {
  const { hour, settings } = input;
  const { office } = hour;
  const parts = hour.parts.flatMap((part) => renderHourPart(part, input.structure));
  const decisions = [...office.explanation.decisions, ...hour.explanation.decisions];
  const blocks = renderDecisionBlocks(decisions, settings.policy);
  const explanation = input.explain
    ? [
        ...renderExplanation("Explication (office de l'heure)", office.explanation.steps),
        '',
        ...renderExplanation("Explication (textes de l'heure)", hour.explanation.steps),
      ]
    : [];
  const lines = [...renderHeader(input), ...parts];
  if (blocks.length > 0) lines.push('', ...blocks);
  if (explanation.length > 0) lines.push('', ...explanation);
  // Une omission cite le Code ; un texte n'est jamais lu ici.
  const toolLines = parts.filter((line) => line.startsWith(TOOL_LINE_MARK));
  return [...lines, ...describeCodeNumbers([...toolLines, ...blocks, ...explanation])];
}
