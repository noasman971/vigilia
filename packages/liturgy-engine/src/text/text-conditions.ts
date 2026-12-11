// Sujets des conditions d'un texte, d'après SetupString.pl de Divinum Officium (`%subjects` l. 18-39,
// `get_tempus_id` l. 165-217, `get_dayname_for_condition` l. 220-252) (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Contexte complet des conditions d'un texte de la messe (lot P13 ; ADR 0008, section 6.4 ;
 * `docs/messe.md`, « Composition des propres », règle 1) : les en-têtes se lisent sans `tempore` ni `die`
 * (`createHeaderConditionContext`) ; un texte se lit avec tous les sujets du jour. Messe seulement :
 * `$hora` n'est ni Vêpres ni Complies, `ad` vaut `missam`, `votiva` et `dioecesis` sont vides
 * (calendrier général, aucune messe votive).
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
import { isLeapYear, type CivilDate, type DayOfWeek } from '../dates/civil-date.ts';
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

/** Temps de Noël et de l'Épiphanie (`get_tempus_id`, branches `Nat` et `Epi`). */
function describeChristmasTempus(week: string, date: CivilDate): string | null {
  const { month, day } = date;
  if (/^Nat/.test(week)) return month === 1 && day >= 6 ? 'Epiphaniæ' : 'Nativitatis';
  if (!/^Epi/.test(week)) return null;
  if (month === 1 && day <= 13) return 'Epiphaniæ';
  if (month === 1 || (month === 2 && (day === 1 || day === 2))) return 'post Epiphaniam post partum';
  return month === 2 ? 'post Epiphaniam' : 'post Pentecosten in hieme';
}

/** Septuagésime, Carême et Passion (`get_tempus_id`). */
function describeLentTempus(week: string, date: CivilDate, dayOfWeek: DayOfWeek): string | null {
  const septuagesima = /^Quadp(\d)/.exec(week);
  if (septuagesima !== null && (Number(septuagesima[1]) < 3 || dayOfWeek < 3)) {
    const { month, day } = date;
    const isPostPartum = month === 1 || (month === 2 && (day === 1 || day === 2));
    return isPostPartum ? 'Septuagesimæ post partum' : 'Septuagesimæ';
  }
  const lent = /^Quad(\d)/.exec(week);
  if (lent !== null && Number(lent[1]) < 5) return 'Quadragesimæ';
  return /^Quad/.test(week) ? 'Passionis' : null;
}

/** Temps pascal (`get_tempus_id`, sans Vêpres ni Complies). */
function describeEasterTempus(week: string, dayOfWeek: DayOfWeek): string | null {
  if (/^Pasc0/.test(week)) return 'Octava Paschæ';
  const paschal = /^Pasc(\d)/.exec(week);
  if (paschal === null) return null;
  const number = Number(paschal[1]);
  if (number < 5 || (number === 5 && dayOfWeek <= 3)) return 'post Octavam Paschæ';
  if (/^Pasc6-(5|6)/.test(week)) return 'post Octavam Ascensionis';
  return number < 7 ? 'Octava Ascensionis' : 'Octava Pentecostes';
}

/** Temps après la Pentecôte (`get_tempus_id`, rubriques de 1960 : ni octave du Saint-Sacrement ni du Sacré-Cœur). */
function describePentecostTempus(week: string, date: CivilDate, dayOfWeek: DayOfWeek): string {
  if (/^Pent01/.test(week) && dayOfWeek === 4) return 'Corpus Christi post Pentecosten';
  if (/^Pent02/.test(week) && dayOfWeek === 5) return 'SSmi Cordis post Pentecosten';
  const isOctoberOrNovember = /^(10|11)\d-/.test(computeOfficeMonthWeek(date) ?? '');
  return /^Pent/.test(week) && !isOctoberOrNovember ? 'post Pentecosten' : 'post Pentecosten in hieme';
}

/**
 * Valeur du sujet `tempore` (`get_tempus_id`, `SS` l. 165-217), pour la messe. Le test d'octobre et
 * de novembre lit la semaine du mois du jour (`$monthday`, posé par `officestring`).
 * @param week Semaine (`$dayname[0]`).
 * @param date Jour.
 * @param dayOfWeek Jour de la semaine.
 */
export function computeTempusId(week: string, date: CivilDate, dayOfWeek: DayOfWeek): string {
  if (/^Adv/.test(week)) return 'Adventus';
  return (
    describeChristmasTempus(week, date) ??
    describeLentTempus(week, date, dayOfWeek) ??
    describeEasterTempus(week, dayOfWeek) ??
    describePentecostTempus(week, date, dayOfWeek)
  );
}

/** Noms fixes du sujet `die` (`get_dayname_for_condition`, l. 225-241), sans Vêpres ni Complies. */
function describeFixedDayName(day: TextDay): string | null {
  const { month, day: dayOfMonth } = day.date;
  const winner = day.winnerFile ?? '';
  if (month === 1 && dayOfMonth === 6) return 'Epiphaniæ';
  if (month === 1 && dayOfMonth === 13) return 'Baptismatis Domini';
  if (/Quad6-4/.test(winner)) return 'Tridui Sacri in Cœna Domini';
  if (/Quad6-5/.test(winner)) return 'Tridui Sacri in Parasceve';
  if (/Quad6-6/.test(winner)) return 'Tridui Sacri Sabbato Sancto';
  if (/10-DU/.test(winner) || /10-DU/.test(day.retainedCommemoration ?? '')) return 'regis DNJC';
  const isAllSouls = month === 11 && (dayOfMonth === 2 || (dayOfMonth === 3 && day.dayOfWeek === 1));
  if (isAllSouls) return 'Omnium Defunctorum';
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
 * Valeur du sujet `die` (`get_dayname_for_condition`, `SS` l. 220-252), pour la messe. `$dayname[2]`
 * (texte de la mémoire) n'est pas lu : vide.
 * @param day Jour du texte.
 */
export function computeDayNameForCondition(day: TextDay): string {
  const fixed = describeFixedDayName(day);
  if (fixed !== null) return fixed;
  const winner = day.winnerFile ?? '';
  if (/Doctor/i.test(day.winnerTitle)) return 'doctorum';
  if (day.date.month === 8 && day.date.day === 6) return 'transfigurationis';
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
