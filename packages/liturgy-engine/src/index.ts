/**
 * Moteur liturgique de Vigilia.
 *
 * Portés depuis Divinum Officium : les conditions de rubriques, et la lecture des renvois avec leurs
 * substitutions (phase 2, lot P03). Échappement « ~ » des lignes déjà traitées (lot P04). Le
 * calendrier de 1960 et la composition de la messe arrivent dans les lots suivants de la phase 2.
 */
export {
  BLANK_LINE_PATTERN,
  CONDITIONAL_PATTERN,
  DEFAULT_RUBRICS_VERSION,
  evaluateCondition,
  processConditionalLines,
} from './conditions.ts';
export type { ConditionContext, ConditionTruth } from './conditions.ts';
export {
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
  assertSupportedCivilDate,
  assertSupportedYear,
  computeDayOfWeek,
  computeDayOfYear,
  convertDayOfYearToDate,
  countDaysInMonth,
  countDaysInYear,
  createCivilDate,
  formatCivilDate,
  isLeapYear,
  isSupportedCivilDate,
  parseCivilDate,
} from './dates/civil-date.ts';
export type { CivilDate, DayOfWeek } from './dates/civil-date.ts';
export { computeDominicalLetters, computeEasterDate, computeFirstAdventSunday } from './dates/computus.ts';
export type { DominicalLetter, DominicalLetters } from './dates/computus.ts';
export {
  computeLiturgicalWeek,
  computeTemporalKey,
  computeWeekNameAfterOccurrence,
  describeWeekDay,
} from './dates/liturgical-week.ts';
export type { LiturgicalWeek } from './dates/liturgical-week.ts';
export { computeMonthWeek } from './dates/month-week.ts';
export type { MonthWeekReading } from './dates/month-week.ts';
export { LEAP_DAY_SANCTORAL_KEY, computeSanctoralKey } from './dates/sanctoral-day.ts';
export { escapeFixedLine, escapeFixedText, isAlteredByConditions, LINE_ESCAPE } from './text/escapes.ts';
export {
  applyInclusionSubstitutions,
  INCLUSION_PATTERN,
  parseInclusion,
  selectLines,
  substituteLikePerl,
  translatePerlPattern,
} from './text/perl-substitution.ts';
export type { Inclusion, InclusionSubstitutionResult } from './text/perl-substitution.ts';
