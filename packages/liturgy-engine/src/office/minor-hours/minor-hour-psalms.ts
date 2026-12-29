// Psaumes des petites heures et de Complies, d'après horas/specials/psalmi.pl de Divinum Officium (`psalmi_minor`
// l. 92-122, 127-140, 232-239, 276-319) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la
// licence : THIRD_PARTY_LICENSES.md.
/**
 * Quels psaumes disent Prime, Tierce, Sexte, None et Complies (`docs/office.md`, section 4.1 ; CR n. 166-175, à
 * vérifier) : ceux de la férie civile, ou ceux du dimanche.
 *
 * Presque toute fête a « Psalmi Dominica » dans sa règle, ou dans celle de son commun « ex ». Le rang décide si ce mot
 * vaut ici : Ire classe, dimanche à toutes ces heures (n. 167) ; IIe classe, à Complies seulement (n. 168) ; IIIe
 * classe, jamais (n. 169). L'office du temps le suit à tout rang, sauf dans l'octave de Noël (n. 175).
 */
import type { DayOfWeek } from '../../dates/civil-date.ts';
import type { HourAbsence, PsalmAssignment, PsalmReference } from '../office-types.ts';
import { parsePsalmList } from '../psalms/psalm-reference.ts';
import {
  isFirstClassRank,
  isOfficeOfSaint,
  isSecondClassRankOrMore,
  isSundayOffice,
  noteMinorHourRule,
  type MinorHourContext,
  type MinorHourRuleId,
  type PsalterHour,
} from './minor-hour-context.ts';
import { readPsalmLine } from './psalm-table.ts';

/** Psaumes d'une heure, et où leur liste a été lue. */
export type MinorHourPsalmList = Pick<PsalmAssignment, 'psalms' | 'psalmSources'>;

/** Psaumes de Prime que Laudes prend un jour de pénitence : le 117 du dimanche, puis celui qui le remplace. */
const FIRST_SUNDAY_PSALM = 117;
const REPLACING_PSALM = 53;
/** Symbole de S. Athanase (*Quicúmque*), numéroté comme un psaume. */
const ATHANASIAN_CREED = 234;

/** Psaume entre crochets (« ,[46] ») : dit à Prime avec le second schéma de Laudes, avant 1960 seulement (l. 276-282). */
const BRACKETED_PSALM = /,?\[\d+\]/g;

const wholePsalm = (number: number): PsalmReference => ({ number, from: null, to: null });

/**
 * « Psalmi (minores) Dominica », dans la règle de l'office ou de son commun « ex ». « Horas1960 feria », dans celle de
 * l'office, l'emporte.
 */
function asksForSundayPsalms({ rules }: MinorHourContext): boolean {
  if (rules.office.minorHourPsalms !== 'season') return rules.office.minorHourPsalms === 'sunday';
  return rules.exCommune?.minorHourPsalms === 'sunday';
}

/** Trois derniers jours de l'octave de Noël (`$winner =~ /Nat[23]/i`). */
const isInChristmasOctave = ({ office }: MinorHourContext): boolean => /Nat[23]/.test(office.file);

/** Prime à None (l. 98-115). */
function hasSundayPsalmsAtDay(context: MinorHourContext): boolean {
  if (!asksForSundayPsalms(context)) return false;
  return isFirstClassRank(context) || !(isOfficeOfSaint(context) || isInChristmasOctave(context));
}

/** Samedi soir, office du dimanche : Complies restent celles du samedi (l. 117-119 ; n. 166b), hors du temps de Noël. */
const isSaturdayBeforeSunday = (context: MinorHourContext): boolean =>
  context.office.dayOfWeek === 6 && isSundayOffice(context) && !context.office.week.startsWith('Nat');

/** Complies (l. 98-119, puis 132-140, qui l'emporte au rang d'une Ire classe : n. 167b et h). */
function hasSundayPsalmsAtCompline(context: MinorHourContext): boolean {
  if (!asksForSundayPsalms(context)) return false;
  if (isFirstClassRank(context)) return true;
  if (isSaturdayBeforeSunday(context)) return false;
  return isSecondClassRankOrMore(context) || !isOfficeOfSaint(context);
}

/**
 * Jour dont l'heure dit les psaumes et l'antienne du psautier : la férie civile, ou le dimanche.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function selectPsalterDay(context: MinorHourContext, hour: PsalterHour): DayOfWeek {
  const hasSundayPsalms =
    hour === 'compline' ? hasSundayPsalmsAtCompline(context) : hasSundayPsalmsAtDay(context);
  return hasSundayPsalms ? 0 : context.office.dayOfWeek;
}

/**
 * Prime d'une fête de Ire classe : le psaume 53 d'abord (l. 232-239, 290-294 ; n. 167e, 172). Un dimanche de Ire classe
 * garde le 117, sauf au temps de Noël, le dimanche après l'Ascension, et si sa règle dit « Prima=53 ».
 */
function hasFestivePrime(context: MinorHourContext): boolean {
  if (!asksForSundayPsalms(context) || !isFirstClassRank(context)) return false;
  return !isSundayOffice(context) || /Nat|Pasc6/.test(context.office.week);
}

/** Psaumes de Prime, après ceux de la liste. */
function adjustPrimePsalms(
  context: MinorHourContext,
  psalms: readonly PsalmReference[],
): readonly PsalmReference[] {
  const { office, rules } = context;
  const isReplaced = rules.office.hasPsalm53AtPrime || office.laudsScheme === 2;
  const [first, ...others] = psalms;
  const takesPsalm53 = hasFestivePrime(context) || (isReplaced && first?.number === FIRST_SUNDAY_PSALM);
  if (takesPsalm53) noteMinorHourRule(context, 'minorhour.psalm-53-at-prime');
  const adjusted = takesPsalm53 ? [wholePsalm(REPLACING_PSALM), ...others] : psalms;
  if (office.week !== 'Pent01' || office.dayOfWeek !== 0) return adjusted;
  noteMinorHourRule(context, 'minorhour.athanasian-creed');
  return [...adjusted, wholePsalm(ATHANASIAN_CREED)];
}

/** Règle qui dit d'où viennent les psaumes : le Code en a deux séries de numéros. */
function findPsalterRule(hour: PsalterHour, day: DayOfWeek): MinorHourRuleId {
  if (hour === 'compline') return day === 0 ? 'compline.sunday-psalms' : 'compline.weekday-psalms';
  return day === 0 ? 'minorhour.sunday-psalms' : 'minorhour.weekday-psalms';
}

/**
 * Psaumes de Prime, Tierce, Sexte, None ou Complies.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 * @returns Les psaumes, ou l'absence de leur ligne au psautier.
 */
export function selectMinorHourPsalms(
  context: MinorHourContext,
  hour: PsalterHour,
): MinorHourPsalmList | HourAbsence {
  const day = selectPsalterDay(context, hour);
  const line = readPsalmLine(context.texts, hour, day);
  if ('kind' in line) return line;
  const psalms = parsePsalmList(line.text.replace(BRACKETED_PSALM, ''));
  if (psalms === null) throw new Error(`Liste de psaumes illisible au psautier : « ${line.text} ».`);
  noteMinorHourRule(context, findPsalterRule(hour, day));
  return {
    psalms: hour === 'prime' ? adjustPrimePsalms(context, psalms) : psalms,
    psalmSources: line.sources,
  };
}
