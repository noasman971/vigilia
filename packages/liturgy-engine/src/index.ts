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
