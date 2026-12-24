// Sujets des conditions d'un texte, d'après SetupString.pl de Divinum Officium (`%subjects` l. 18-39,
// `get_tempus_id` l. 165-217, `get_dayname_for_condition` l. 220-252) (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Contexte complet des conditions d'un texte de la messe (lot P13 ; ADR 0008, section 6.4 ;
 * `docs/messe.md`, « Composition des propres », règle 1) : les en-têtes se lisent sans `tempore` ni `die`
 * (`createHeaderConditionContext`) ; un texte se lit avec tous les sujets du jour. Pour la messe
 * (`createTextConditionContext`), `$hora` n'est ni Vêpres ni Complies, `ad` vaut `missam`, `votiva` et
 * `dioecesis` sont vides (calendrier général, aucune messe votive).
 *
 * L'office (phase 5, lot L4 ; ADR 0010, section 4.3) lit les deux mêmes sujets, `tempore` et `die`, avec
 * l'heure (`TextMoment`) : à Vêpres et à Complies, plusieurs temps et plusieurs jours commencent la veille au
 * soir. Contexte de l'office : `createOfficeConditionContext` (`src/office/texts/office-conditions.ts`). Sans
 * moment donné, les deux fonctions rendent ce que lit la messe.
 *
 * Point de décision `nonRubrica1960Condition` (confirmation, une seule option `do`) : une condition
 * « non rubrica 1960 » se juge comme DO, sur le temps (« non » n'est pas un sujet : `vero` lit la
 * condition comme un motif cherché dans `get_tempus_id`), donc fausse en 1960. 10 clés de textes
 * (`Tempora/Pasc5-3`, `Pasc5-3t`).
 */
import type { StoredVariant } from '@vigilia/content-schema';
import { confirmWithTrace } from '../calendar/calendar-decisions.ts';
import { computeOfficeMonthWeek } from '../calendar/office-string.ts';
import { evaluateCondition, type ConditionContext } from '../conditions.ts';
import { computeDayOfWeek, isLeapYear, type CivilDate, type DayOfWeek } from '../dates/civil-date.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';

/** Ce que lisent les sujets des conditions d'un texte de la messe. */
export type TextDay = {
  readonly date: CivilDate;
  readonly dayOfWeek: DayOfWeek;
  /** Semaine (`$dayname[0]`, `getweek` de la messe). */
  readonly week: string;
  /** Numéro de la messe (`$missanumber`). */
  readonly massNumber: number;
  /** Formulaire (`$winner`), ou `null`. */
  readonly winnerFile: string | null;
  /** Titre du formulaire (`$dayname[1]`, premier champ de [Rank]). */
  readonly winnerTitle: string;
  /** Règle du formulaire (`$winner{Rule}`). */
  readonly winnerRule: string;
  /** Mémoire retenue (`$commemoratio`), ou `null`. */
  readonly retainedCommemoration: string | null;
  /** Commun (`$commune`), ou `null`. */
  readonly commune: string | null;
};

/** Ce que `get_tempus_id` et `get_dayname_for_condition` lisent de l'heure (`SS` l. 169-171, 224). */
export type TextMoment = {
  /** Vêpres ou Complies (`$vesp_or_comp`). */
  readonly isEvening: boolean;
  /** Semaine du mois (`$monthday`, « 102-3 »), ou `null`. */
  readonly monthWeek: string | null;
};

/** Moment que lit la messe : ni Vêpres ni Complies, semaine du mois du jour. */
function describeMassMoment(date: CivilDate): TextMoment {
  return { isEvening: false, monthWeek: computeOfficeMonthWeek(date) };
}

/** Temps d'après la naissance du Seigneur (« post partum ») : du 14 janvier au 2 février, None comprise. */
function isPostPartum({ month, day }: CivilDate, isEvening: boolean): boolean {
  return month === 1 || (month === 2 && (day === 1 || (day === 2 && !isEvening)));
}

/** Temps de Noël et de l'Épiphanie (`get_tempus_id`, branches `Nat` et `Epi`). */
function describeChristmasTempus(week: string, date: CivilDate, isEvening: boolean): string | null {
  const { month, day } = date;
  if (/^Nat/.test(week)) {
    return month === 1 && (day >= 6 || (day === 5 && isEvening)) ? 'Epiphaniæ' : 'Nativitatis';
  }
  if (!/^Epi/.test(week)) return null;
  if (month === 1 && day <= 13) return 'Epiphaniæ';
  if (isPostPartum(date, isEvening)) return 'post Epiphaniam post partum';
  return month === 2 ? 'post Epiphaniam' : 'post Pentecosten in hieme';
}

/** Septuagésime, Carême et Passion (`get_tempus_id`). */
function describeLentTempus(
  week: string,
  date: CivilDate,
  dayOfWeek: DayOfWeek,
  isEvening: boolean,
): string | null {
  const septuagesima = /^Quadp(\d)/.exec(week);
  if (septuagesima !== null && (Number(septuagesima[1]) < 3 || dayOfWeek < 3)) {
    return isPostPartum(date, isEvening) ? 'Septuagesimæ post partum' : 'Septuagesimæ';
  }
  const lent = /^Quad(\d)/.exec(week);
  if (lent !== null && Number(lent[1]) < 5) return 'Quadragesimæ';
  return /^Quad/.test(week) ? 'Passionis' : null;
}

/** Temps pascal (`get_tempus_id`). Le mercredi soir de la semaine `Pasc5` est déjà de l'Ascension. */
function describeEasterTempus(week: string, dayOfWeek: DayOfWeek, isEvening: boolean): string | null {
  if (/^Pasc0/.test(week)) return isEvening && dayOfWeek === 6 ? 'Vigilia Paschalis' : 'Octava Paschæ';
  const paschal = /^Pasc(\d)/.exec(week);
  if (paschal === null) return null;
  const number = Number(paschal[1]);
  const isBeforeAscension = dayOfWeek < 3 || (dayOfWeek === 3 && !isEvening);
  if (number < 5 || (number === 5 && isBeforeAscension)) return 'post Octavam Paschæ';
  if (/^Pasc6-(5|6)/.test(week)) return 'post Octavam Ascensionis';
  return number < 7 ? 'Octava Ascensionis' : 'Octava Pentecostes';
}

/**
 * Temps après la Pentecôte (`get_tempus_id`, rubriques de 1960 : ni octave du Saint-Sacrement ni du Sacré-Cœur ;
 * les branches du soir de ces deux octaves n'ont donc rien à porter).
 */
function describePentecostTempus(week: string, monthWeek: string | null, dayOfWeek: DayOfWeek): string {
  if (/^Pent01/.test(week) && dayOfWeek === 4) return 'Corpus Christi post Pentecosten';
  if (/^Pent02/.test(week) && dayOfWeek === 5) return 'SSmi Cordis post Pentecosten';
  const isOctoberOrNovember = /^(10|11)\d-/.test(monthWeek ?? '');
  return /^Pent/.test(week) && !isOctoberOrNovember ? 'post Pentecosten' : 'post Pentecosten in hieme';
}

/**
 * Valeur du sujet `tempore` (`get_tempus_id`, `SS` l. 165-217). Le test d'octobre et de novembre lit la
 * semaine du mois (`$monthday`, posé par `officestring`).
 * @param week Semaine (`$dayname[0]`).
 * @param date Jour civil.
 * @param dayOfWeek Jour de la semaine, civil.
 * @param moment Heure et semaine du mois (par défaut : ce que lit la messe).
 */
export function computeTempusId(
  week: string,
  date: CivilDate,
  dayOfWeek: DayOfWeek,
  moment: TextMoment = describeMassMoment(date),
): string {
  if (/^Adv/.test(week)) return 'Adventus';
  return (
    describeChristmasTempus(week, date, moment.isEvening) ??
    describeLentTempus(week, date, dayOfWeek, moment.isEvening) ??
    describeEasterTempus(week, dayOfWeek, moment.isEvening) ??
    describePentecostTempus(week, moment.monthWeek, dayOfWeek)
  );
}

/** Ce que lit le sujet `die` : le jour d'un texte de la messe, ou d'une heure. */
export type NamedDay = Omit<TextDay, 'massNumber' | 'commune'> & {
  /** Texte de la mémoire (`$dayname[2]`) ; absent à la messe, qui ne le lit pas. */
  readonly commemorationTitle?: string;
};

/**
 * Commémoraison de tous les fidèles défunts : le 2 novembre (le 3 si le 2 est un dimanche), et le 1er au soir
 * (`SS` l. 233-236). DO excepte un samedi, mais demande `day_of_week(11, 1, $year)`, donc le 11 janvier :
 * arguments inversés, faux les années bissextiles (1er novembre 2020 et 2008). Repris tel quel : aucun texte de
 * 1960 ne lit cette valeur (relevé dans la copie, 24 décembre 2026).
 */
function isAllSouls({ date, dayOfWeek }: NamedDay, isEvening: boolean): boolean {
  if (date.month !== 11) return false;
  if (date.day === 2 || (date.day === 3 && dayOfWeek === 1)) return true;
  const hasEve = computeDayOfWeek({ year: date.year, month: 1, day: 11 }) !== 6;
  return date.day === 1 && isEvening && hasEve;
}

/** Noms fixes du sujet `die` (`get_dayname_for_condition`, l. 225-241) ; le soir, quatre jours commencent. */
function describeFixedDayName(day: NamedDay, isEvening: boolean): string | null {
  const { month, day: dayOfMonth } = day.date;
  const winner = day.winnerFile ?? '';
  if (month === 1 && (dayOfMonth === 6 || (dayOfMonth === 5 && isEvening))) return 'Epiphaniæ';
  if (month === 1 && (dayOfMonth === 13 || (dayOfMonth === 12 && isEvening))) return 'Baptismatis Domini';
  if (/Quad6-4/.test(winner)) return 'Tridui Sacri in Cœna Domini';
  if (/Quad6-5/.test(winner)) return 'Tridui Sacri in Parasceve';
  if (/Quad6-6/.test(winner)) return 'Tridui Sacri Sabbato Sancto';
  if (/Pasc0-0/.test(winner) && isEvening && day.dayOfWeek === 6) return 'Vigilia Paschalis';
  if (/10-DU/.test(winner) || /10-DU/.test(day.retainedCommemoration ?? '')) return 'regis DNJC';
  if (isAllSouls(day, isEvening)) return 'Omnium Defunctorum';
  const named: Readonly<Record<string, string>> = {
    '11-3': 'Malachiae',
    '11-4': 'Caroli',
    '12-6': 'Nicolai',
    '12-28': 'Nat28',
    '12-29': 'Nat29',
  };
  return named[`${month}-${dayOfMonth}`] ?? null;
}

/**
 * Valeur du sujet `die` (`get_dayname_for_condition`, `SS` l. 220-252). La messe ne donne pas
 * `$dayname[2]` (texte de la mémoire), qui n'y est pas lu.
 * @param day Jour du texte.
 * @param isEvening Vêpres ou Complies (faux à la messe).
 */
export function computeDayNameForCondition(day: NamedDay, isEvening = false): string {
  const fixed = describeFixedDayName(day, isEvening);
  if (fixed !== null) return fixed;
  const winner = day.winnerFile ?? '';
  if (/Doctor/i.test(day.winnerTitle) || /Doctor/i.test(day.commemorationTitle ?? '')) return 'doctorum';
  const { month, day: dayOfMonth } = day.date;
  if (month === 8 && (dayOfMonth === 6 || (dayOfMonth === 5 && isEvening))) return 'transfigurationis';
  // DO n'y arrive jamais en 1960 (`$winner` y finit par « .txt », et le motif par « $ ») ; aucun texte ne lit ce nom.
  if (/09-15$|09-DT|Quad5-5$/.test(winner)) return 'septem doloris';
  if (/12-25/.test(winner)) return 'Nativitatis';
  if (/Epi1-[1-6]/.test(day.week)) return 'post Dominicam infra Octavam Epiphaniæ';
  if (/08-20|00-VB/.test(winner)) return 'Bernardi';
  return /3 lectio/i.test(day.winnerRule) ? '3 lectionum' : '';
}

/**
 * Contexte complet des conditions d'un texte de la messe (`%subjects`, `SS` l. 18-39).
 * @param day Jour du texte.
 */
export function createTextConditionContext(day: TextDay): ConditionContext {
  return {
    subjects: {
      tempore: computeTempusId(day.week, day.date, day.dayOfWeek),
      missa: String(day.massNumber),
      die: computeDayNameForCondition(day),
      feria: String(day.dayOfWeek + 1),
      commune: day.commune ?? '',
      votiva: '',
      officio: day.winnerTitle,
      ad: 'missam',
      mense: String(day.date.month),
      anno: isLeapYear(day.date.year) ? 'bissextili' : 'communi',
      dioecesis: '',
    },
  };
}

/** Condition visée par `nonRubrica1960Condition`. */
const NON_RUBRICA_1960_PATTERN = /\bnon\s+rubrica\s+1960\b/i;

/**
 * Vrai si la condition d'une variante est vraie ce jour-là. Une condition « non rubrica 1960 » passe
 * par le point de décision `nonRubrica1960Condition` (confirmation de DO).
 * @param condition Condition de la variante (`''` : toujours vraie).
 * @param context Contexte complet des conditions.
 * @param decisions Réglages et carnet.
 */
export function evaluateTextCondition(
  condition: string,
  context: ConditionContext,
  decisions: DecisionContext,
): boolean {
  const isTrue = evaluateCondition(condition, context) === true;
  if (!NON_RUBRICA_1960_PATTERN.test(condition)) return isTrue;
  const describe = (value: boolean) => (value ? 'vraie' : 'fausse');
  const decided = confirmWithTrace('nonRubrica1960Condition', isTrue, decisions, describe);
  const parameters = { condition, truth: describe(decided.value) };
  recordStep(decisions.recorder, 'texts.non-rubrica-1960', parameters, decided.decision);
  return decided.value;
}

/**
 * Variante gardée par `setupstring` : la dernière, dans l'ordre de la base, dont la condition est vraie.
 * @param variants Variantes d'une section, dans l'ordre de la base.
 * @param context Contexte complet des conditions.
 * @param decisions Réglages et carnet.
 */
export function selectTextVariant(
  variants: readonly StoredVariant[],
  context: ConditionContext,
  decisions: DecisionContext,
): StoredVariant | null {
  let selected: StoredVariant | null = null;
  for (const variant of variants) {
    if (evaluateTextCondition(variant.variantCondition, context, decisions)) selected = variant;
  }
  return selected;
}
