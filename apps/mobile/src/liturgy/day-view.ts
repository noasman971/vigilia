/**
 * Ce que les écrans montrent d'un jour : titres latins, classe, couleur, mémoires, messes. Pur : le moteur
 * et l'instantané du calendrier arrivent en arguments ; aucun `Date` à heure, sauf pour lire le jour du
 * téléphone.
 *
 * Aucun titre n'est écrit ici. Celui d'un office ou d'une messe est dans sa ligne de rang, complétée par le
 * moteur ; celui d'une mémoire, au même endroit si c'est l'office du temporal de ce jour, sinon dans l'en-tête
 * de son fichier ; celui d'une mémoire incluse dans un office (sainte Anastasie à la seconde messe de Noël),
 * dans la première ligne « ! » de sa section `[Commemoratio…]`. Une mémoire que la base ne nomme pas est
 * comptée, jamais nommée à sa place.
 */
import type { CalendarData } from '@vigilia/content-schema';
import {
  computeDayOfYear,
  convertDayOfYearToDate,
  countDaysInYear,
  createHeaderConditionContext,
  findHeaderReadingDomain,
  formatCivilDate,
  parseCivilDate,
  parseRankLine,
  readHeaderSection,
  readRankLine,
  type CivilDate,
  type ColorAssignment,
  type ColorPartId,
  type Commemoration,
  type DayOfWeek,
  type LiturgicalClassNumber,
  type LiturgicalColor,
  type LiturgicalDay,
  type LiturgicalPeriodId,
  type MassPlan,
  type PlannedMass,
} from '@vigilia/liturgy-engine';
import type { AppEngine } from './engine.ts';
import { isFirstDayOfPeriod } from './season-words.ts';

/** Années confrontées, jour par jour, à Divinum Officium (`docs/fidelite.md`). */
export const VERIFIED_YEARS = { first: 2020, last: 2050 } as const;

/** Phrase montrée pour un jour hors de `VERIFIED_YEARS`. */
export const UNVERIFIED_YEAR_TEXT = 'Non vérifié pour cette année.';

/** Couleur d'un office ou d'une messe. */
export type ColorView = {
  readonly color: LiturgicalColor;
  /** Couleur permise à sa place (rose des deux dimanches), ou `null`. */
  readonly allowedColor: LiturgicalColor | null;
  /** Parties qui ont leur couleur (Vendredi saint : action liturgique, communion) ; vide d'ordinaire. */
  readonly parts: readonly { readonly part: ColorPartId; readonly color: LiturgicalColor }[];
};

/** Une messe du jour, en résumé. */
export type MassSummary = {
  readonly massNumber: number;
  /** Titre latin du formulaire. */
  readonly title: string;
  /** Nom latin parmi les messes du jour (« missa prima »), ou `null`. */
  readonly choice: string | null;
  readonly classNumber: LiturgicalClassNumber | null;
  readonly color: ColorView | null;
  /** Vendredi et Samedi saints : un texte continu, qui tient lieu de l'ordinaire. */
  readonly isFullText: boolean;
  readonly commemorationTitles: readonly string[];
  /** Mémoires dites, mais sans titre dans la base. */
  readonly untitledCommemorationCount: number;
};

/** Un jour, tel que les écrans le montrent. */
export type DayView = {
  /** « 2026-12-23 ». */
  readonly date: string;
  /** 0 = dimanche, comme le moteur. */
  readonly dayOfWeek: DayOfWeek;
  /** Temps liturgique (« Avent », « Semaine sainte »), à Laudes. */
  readonly period: LiturgicalPeriodId;
  /** Vrai le premier jour de ce temps. */
  readonly isPeriodStart: boolean;
  /** Titre latin de l'office ; vide si la base n'en a pas (aucun cas de 2020 à 2050). */
  readonly title: string;
  readonly classNumber: LiturgicalClassNumber | null;
  readonly color: ColorView | null;
  /** Mémoires de Laudes, dans l'ordre où elles sont dites. */
  readonly commemorationTitles: readonly string[];
  readonly untitledCommemorationCount: number;
  readonly masses: readonly MassSummary[];
  /** Messe montrée d'abord, ou `null` : au choix. */
  readonly shownMassNumber: number | null;
  /** Dimanche, 1re classe, ou fête de 2e classe : la page de titre du missel. */
  readonly isFeast: boolean;
  /** Vrai de 2020 à 2050. */
  readonly isVerifiedYear: boolean;
};

/** Domaine d'un lecteur : l'office ou la messe. */
type Domain = 'horas' | 'missa';

/** Office du temporal d'un jour, tel que le moteur l'a lu et complété ; `null` si ce jour n'en a pas. */
type TemporalOffice = LiturgicalDay['office']['candidates']['temporal']['office'];

/** Sections d'une mémoire incluse dans un office ou un formulaire, dans l'ordre où on y cherche son titre. */
const EMBEDDED_SECTIONS: Readonly<Record<Domain, readonly string[]>> = {
  horas: ['Commemoratio 2', 'Commemoratio'],
  missa: ['Commemoratio Oratio'],
};

/** Identifiant qui est un fichier (« Sancti/09-01 »), sans « #Commemoratio » ni « #Vigilia ». */
const FILE_IDENTIFIER_PATTERN = /^[^\s#]+\/[^\s#]+$/u;

/**
 * Titre latin de l'office d'un jour, tel que le moteur le complète : semaine du mois (« … I. Augusti »), Quatre-Temps de
 * septembre. Vide si la base n'en a pas.
 */
export const readOfficeTitle = ({ office }: Pick<LiturgicalDay, 'office'>): string =>
  office.precedence.rankLine?.title.trim() ?? '';

/**
 * Titre d'un fichier, lu dans son [Rank] (ou son [Officium]) pour ce jour, ou `null`. Sans ce que le moteur ajoute au
 * titre de l'office du jour : pour celui-ci, `readOfficeTitle`.
 */
export function readFileTitle(
  data: CalendarData,
  domain: Domain,
  file: string,
  date: CivilDate,
): string | null {
  const readingDomain = findHeaderReadingDomain(data, domain, file);
  if (readingDomain === null) return null;
  const line = readRankLine(data, readingDomain, file, createHeaderConditionContext(date, domain));
  const title = line === null ? '' : parseRankLine(line).title.trim();
  return title === '' ? null : title;
}

/** Titre d'une mémoire incluse : première ligne « !… » de sa section, sans le signe, ou `null`. */
function readEmbeddedTitle(data: CalendarData, domain: Domain, file: string, date: CivilDate): string | null {
  const context = createHeaderConditionContext(date, domain);
  for (const section of EMBEDDED_SECTIONS[domain]) {
    const text = readHeaderSection(data, { domain, file, section }, context) ?? '';
    const line = text.split('\n').find((candidate) => /^!+\s*\S/u.test(candidate));
    if (line !== undefined) return line.replace(/^!+\s*/u, '').trim();
  }
  return null;
}

/**
 * Titre latin d'une mémoire, ou `null` si la base ne la nomme pas. Un jour de l'octave de Noël dit à la
 * messe d'un saint (`Tempora/Nat26`, lu dans `Sancti/12-26`) prend le titre de son propre fichier.
 * @param temporal Office du temporal de ce jour, dans ce domaine. Mis en mémoire, il garde le titre que le moteur lui a
 *   donné, comme `readOfficeTitle` : semaine du mois, Quatre-Temps de septembre. Son fichier seul ne les dit pas.
 */
export function readCommemorationTitle(
  data: CalendarData,
  domain: Domain,
  item: Commemoration,
  date: CivilDate,
  temporal: TemporalOffice = null,
): string | null {
  if (item.origin === 'commemorated-office' && item.file === temporal?.file) {
    const title = temporal.rank?.title.trim() ?? '';
    if (title !== '') return title;
  }
  if (FILE_IDENTIFIER_PATTERN.test(item.id)) return readFileTitle(data, domain, item.id, date);
  // Une vigile n'a pas de titre à elle dans le fichier de sa fête : on ne lui prête pas celui de la fête.
  return item.origin === 'vigil' ? null : readEmbeddedTitle(data, domain, item.file, date);
}

function describeCommemorations(
  data: CalendarData,
  domain: Domain,
  items: readonly Commemoration[],
  date: CivilDate,
  temporal: TemporalOffice,
) {
  const titles = items.map((item) => readCommemorationTitle(data, domain, item, date, temporal));
  const commemorationTitles = titles.filter((title) => title !== null);
  return { commemorationTitles, untitledCommemorationCount: titles.length - commemorationTitles.length };
}

/** Couleur d'un office ou d'une messe, sans ses règles ; `null` si le moteur n'en a trouvé aucune. */
export function describeColor(assignment: ColorAssignment | null): ColorView | null {
  if (assignment === null) return null;
  const parts = assignment.parts.map(({ part, color }) => ({ part, color }));
  return { color: assignment.color, allowedColor: assignment.permittedColor, parts };
}

function describeMass(mass: PlannedMass, { day, date }: MassPlan, data: CalendarData): MassSummary {
  return {
    massNumber: mass.massNumber,
    title: mass.rankLine?.title.trim() ?? '',
    choice: mass.choice,
    classNumber: day.liturgicalClass.classNumber,
    color: describeColor(mass.color),
    isFullText: mass.isFullText,
    ...describeCommemorations(data, 'missa', mass.commemorations, date, day.candidates.temporal.office),
  };
}

/** Féries, samedis et jours dans une octave : leur titre commence ainsi. */
const WEEKDAY_TITLE_PATTERN = /^(?:Feria|Sabbato|Die)/u;

/**
 * Page de titre du missel (maquette C, `estFete`) : 1re classe, dimanche, ou 2e classe hors des féries, des
 * samedis et des jours dans une octave. Un choix de mise en page, pas une règle liturgique.
 */
export function isFeastDay(day: Pick<DayView, 'classNumber' | 'dayOfWeek' | 'title'>): boolean {
  if (day.classNumber === 1 || day.dayOfWeek === 0) return true;
  return day.classNumber === 2 && !WEEKDAY_TITLE_PATTERN.test(day.title);
}

/** Vrai de 2020 à 2050 : années confrontées à Divinum Officium. */
export function isVerifiedYear(year: number): boolean {
  return year >= VERIFIED_YEARS.first && year <= VERIFIED_YEARS.last;
}

/**
 * Jour tel que les écrans le montrent.
 * @param engine Moteur de l'app (jour et plan de la messe suffisent).
 * @param data Instantané du calendrier, le même que celui du moteur.
 * @param date « AAAA-MM-JJ ».
 * @throws RangeError si la date n'existe pas ou n'est pas de 1583 à 4099.
 */
export function describeDay(
  engine: Pick<AppEngine, 'day' | 'plan'>,
  data: CalendarData,
  date: string,
): DayView {
  const day = engine.day(date);
  const plan = engine.plan(date);
  const heading = {
    date,
    dayOfWeek: day.dayOfWeek,
    title: readOfficeTitle(day),
    classNumber: day.office.liturgicalClass.classNumber,
  };
  return {
    ...heading,
    period: day.season.period,
    isPeriodStart: isFirstDayOfPeriod(day.date),
    color: describeColor(day.color),
    ...describeCommemorations(
      data,
      'horas',
      day.laudesCommemorations,
      day.date,
      day.office.candidates.temporal.office,
    ),
    masses: plan.masses.map((mass) => describeMass(mass, plan, data)),
    shownMassNumber: plan.shownMassNumber,
    isFeast: isFeastDay(heading),
    isVerifiedYear: isVerifiedYear(day.date.year),
  };
}

/**
 * Date à `count` jours de celle-ci, sans fuseau.
 * @throws RangeError si la date lue ou rendue n'est pas de 1583 à 4099.
 */
export function addDays(date: string, count: number): string {
  const start = parseCivilDate(date);
  let year = start.year;
  let dayOfYear = computeDayOfYear(start) + count;
  while (dayOfYear < 1) {
    year -= 1;
    dayOfYear += countDaysInYear(year);
  }
  while (dayOfYear > countDaysInYear(year)) {
    dayOfYear -= countDaysInYear(year);
    year += 1;
  }
  return formatCivilDate(convertDayOfYearToDate(year, dayOfYear));
}

/** Jour civil du téléphone, dans son fuseau : seul endroit où l'app lit une horloge. */
export function todayInPhoneTimeZone(now: Date): string {
  return formatCivilDate({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}
