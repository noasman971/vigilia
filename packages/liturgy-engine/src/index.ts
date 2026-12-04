/**
 * Moteur liturgique de Vigilia.
 *
 * Seules les conditions de rubriques portées depuis Divinum Officium sont là.
 * Le calendrier de 1960 et la composition de la messe arrivent en phase 2.
 */
export {
  BLANK_LINE_PATTERN,
  CONDITIONAL_PATTERN,
  DEFAULT_RUBRICS_VERSION,
  evaluateCondition,
  processConditionalLines,
} from './conditions.ts';
export type { ConditionContext, ConditionTruth } from './conditions.ts';
