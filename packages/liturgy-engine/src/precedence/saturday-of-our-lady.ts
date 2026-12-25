// Office de la Vierge le samedi, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 423-443 ;
// lettre du commun, `precedence`, l. 1722-1729) (licence MIT, Copyright (c) 2026 Divinum Officium).
// Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Office de la Vierge le samedi (lot P10 ; `docs/calendrier.md`, « Occurrence »). Un samedi où le
 * temporal et le sanctoral sont sous le rang 1.4, le temporal devient le commun `C10<lettre>`, avec
 * la ligne de rang que pose le code de DO (constante, l. 440). La règle du temporal reste (DO ne
 * remplace que `$tempora{Rank}`).
 */
import type { CivilDate } from '../dates/civil-date.ts';
import { confirmWithTrace, decideWithTrace } from '../calendar/calendar-decisions.ts';
import { readCivilDate } from '../calendar/office-string.ts';
import { parseRankLine } from '../data/rank-line.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { LiturgicalWeek } from '../dates/liturgical-week.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import { describeSide, type OccurrenceInput, type OccurrenceState } from './occurrence-state.ts';

/** Seuil des deux rangs (l. 425-426). */
const SATURDAY_THRESHOLD = 1.4;
/** Titre de la ligne de rang posée par le code de DO (l. 440, 1869). */
export const SATURDAY_OFFICE_TITLE = 'Sanctæ Mariæ Sabbato';

/**
 * Commun de l'office du samedi (`$C10`, l. 1722-1729) : `C10a` en Avent, `C10b` en janvier et le
 * 1er février, `C10c` après l'Épiphanie et de la Septuagésime à la Passion, `C10Pasc` au temps pascal,
 * `C10` sinon.
 * @param week Nom de la semaine (`$dayname[0]` de `precedence`) du jour où l'on est.
 * @param date Jour où l'on est : la veille, pour l'office du lendemain.
 */
export function describeSaturdayCommune(week: LiturgicalWeek, date: CivilDate): string {
  if (/Adv/i.test(week)) return 'C10a';
  if (date.month === 1 || (date.month === 2 && date.day === 1)) return 'C10b';
  if (/(Epi|Quad)/i.test(week)) return 'C10c';
  return /Pasc/i.test(week) ? 'C10Pasc' : 'C10';
}

/** Samedi où le temporal est sous le seuil (l. 424-425 ; CR n. 78, à vérifier). */
function isSaturdayCandidate(state: OccurrenceState, input: OccurrenceInput): boolean {
  return input.dayOfWeek === 6 && state.temporal.value < SATURDAY_THRESHOLD;
}

/** Règle notée quand l'office du samedi est posé. */
type SaturdayRule = 'occurrence.saturday-of-our-lady' | 'occurrence.saturday-of-our-lady-january-12';

/** Issue : office du samedi posé ou non, règle notée s'il l'est, et la décision consultée. */
type SaturdayOutcome = {
  readonly isApplied: boolean;
  readonly ruleId: SaturdayRule;
  readonly decision: AppliedDecision | null;
};

/**
 * Samedi 12 janvier où le sanctoral (rang 1.4 ou plus) empêche l'office : `saturdayJanuary12Office`
 * (CR n. 78, à vérifier). Office posé par l'option `saturday-office` : règle à part (le modèle de
 * `occurrence.saturday-of-our-lady` dit « tout est sous le rang 1.4 »).
 */
function decideJanuary12(state: OccurrenceState, input: OccurrenceInput): SaturdayOutcome {
  const describe = (isApplied: boolean) =>
    isApplied ? 'office de la Vierge le samedi' : `${describeSide(state.sanctoral)} (férie)`;
  const outcomes = { do: () => false, 'saturday-office': () => true };
  const decided = decideWithTrace('saturdayJanuary12Office', outcomes, input.decisions, describe);
  const ruleId = 'occurrence.saturday-of-our-lady-january-12';
  return { isApplied: decided.value, ruleId, decision: decided.decision };
}

/**
 * Décisions : `saturdayJanuary12Office` le samedi 12 janvier (`decideJanuary12`) ;
 * `saturdayOfOurLadyInChristmastide` (confirmation ; CR n. 78, à vérifier) les samedis du 2 au
 * 11 janvier où l'office est posé.
 */
function decideSaturdayOffice(state: OccurrenceState, input: OccurrenceInput): SaturdayOutcome {
  const { month, day } = input.date;
  const isBelowThreshold = state.sanctoral.value < SATURDAY_THRESHOLD;
  if (month === 1 && day === 12 && !isBelowThreshold) return decideJanuary12(state, input);
  const ruleId = 'occurrence.saturday-of-our-lady';
  if (!isBelowThreshold) return { isApplied: false, ruleId, decision: null };
  if (month !== 1 || day < 2 || day > 11) return { isApplied: true, ruleId, decision: null };
  const describe = () => 'office de la Vierge le samedi';
  const decided = confirmWithTrace('saturdayOfOurLadyInChristmastide', true, input.decisions, describe);
  return { isApplied: true, ruleId, decision: decided.decision };
}

/**
 * Office de la Vierge le samedi (l. 423-443 ; CR n. 78, à vérifier). Le temporal de rang 1.15 passerait
 * en tête des commémoraisons (aucun en 1960).
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 */
export function applySaturdayOfOurLady(state: OccurrenceState, input: OccurrenceInput): OccurrenceState {
  if (!isSaturdayCandidate(state, input)) return state;
  const outcome = decideSaturdayOffice(state, input);
  const recorder = input.decisions.recorder;
  const sanctoral = describeSide(state.sanctoral);
  if (!outcome.isApplied) {
    if (outcome.decision !== null) {
      recordStep(recorder, 'occurrence.saturday-of-our-lady-impeded', { file: sanctoral }, outcome.decision);
    }
    return state;
  }
  const commune = describeSaturdayCommune(input.week, readCivilDate(input));
  const demoted = state.temporal.value === 1.15 ? state.temporal.file : null;
  const commemorations = demoted === null ? state.commemorations : [demoted, ...state.commemorations];
  const rank = parseRankLine(`${SATURDAY_OFFICE_TITLE};;Simplex;;1.3;;vide ${commune}`);
  const temporal = { ...state.temporal, file: `Commune/${commune}`, rank, value: rank.rank };
  recordStep(recorder, outcome.ruleId, { file: temporal.file, sanctoral }, outcome.decision);
  return { ...state, temporal, commemorations };
}
