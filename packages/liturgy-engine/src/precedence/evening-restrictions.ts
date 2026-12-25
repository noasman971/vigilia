// Restrictions du sanctoral le soir, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 294-359)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Ce que le sanctoral perd le soir, avant les retraits de l'occurrence (phase 5, lot L6 ; `docs/office.md`,
 * section 3.2, étapes 1 et 2). À Matines, à Laudes, aux petites heures et à la messe, rien ne change ici.
 *
 * - **Demain vu de la veille** (moment `eve`, l. 307-320) : l'office des défunts n'a pas de premières Vêpres
 *   (1er novembre au soir) ; la vigile de Noël cède au IVe dimanche de l'Avent (23 décembre au soir).
 * - **Aujourd'hui, à Vêpres** (moment `second-vespers`, l. 324-355) : une vigile n'a pas de secondes Vêpres,
 *   sauf celle du 9 août (confirmation `laurenceVigilSecondVespers`) ; un office de rang inférieur à 2 non plus, s'il
 *   y a un office du temps, **sauf du 7 au 12 janvier** ; l'office des défunts finit après None quand le 2 novembre est un samedi.
 *
 * Le saint ôté laisse ses mémoires (`@commemoentries`). Non porté : les branches des autres rubriques, et
 * `$caller` (heures appelées par une autre).
 *
 * Une règle de transfert a pu ôter déjà l'office du jour : elle met à sa place un fichier qui n'existe pas
 * (`Sancti/X-X`, `Sancti/X/X` : `calendar/special-files.ts`) ou sans [Rank] (`Commune/Propaganda`). L'effet reste
 * celui de DO, mais aucune étape n'est notée : sa phrase serait fausse.
 */
import type { CivilDate } from '../dates/civil-date.ts';
import { readCivilDate } from '../calendar/office-string.ts';
import { confirmWithTrace } from '../calendar/calendar-decisions.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { RuleId } from '../explanation/rule-catalogue.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import {
  describeSide,
  EMPTY_SIDE,
  readSideLine,
  type OccurrenceInput,
  type OccurrenceSide,
  type OccurrenceState,
} from './occurrence-state.ts';

/** Rang sous lequel un office des saints n'a pas de secondes Vêpres (l. 338). */
const SECOND_VESPERS_RANK = 2;

/** Rang que DO donne à l'office des défunts hors de ses heures (l. 310, 354) : le temporal l'emporte. */
const ALL_SOULS_EVENING_RANK = 1;

/** Restriction : règle à noter, ou `null` s'il n'y a pas d'office à nommer, et ce qui reste du sanctoral. */
type EveningRestriction = {
  readonly ruleId: RuleId | null;
  readonly sanctoral: OccurrenceSide;
  readonly decision?: AppliedDecision;
};

/**
 * Vrai pour l'office des défunts (l. 348-350).
 * @param side Office lu.
 */
export function isAllSouls(side: OccurrenceSide): boolean {
  return /Omnium Fidelium defunctorum/i.test(readSideLine(side));
}

/**
 * Les défunts n'ont pas de premières Vêpres (l. 307-311 ; confirmation `allSoulsFirstVespers`, VAR n. 58) : trace à
 * noter avec la règle.
 * @param decisions Réglages et carnet.
 */
export function confirmAllSoulsWithoutFirstVespers(decisions: OccurrenceInput['decisions']): AppliedDecision {
  const outcome = 'sans premières Vêpres : l’office commence à Matines';
  return confirmWithTrace('allSoulsFirstVespers', outcome, decisions, (value) => value).decision;
}

/** Office des défunts hors de ses heures : rang 1, ligne vide (`$srank = ''`) ; fichier et titre restent. */
function lowerAllSouls(side: OccurrenceSide): OccurrenceSide {
  const rank = side.rank === null ? null : { ...side.rank, line: '' };
  return { ...side, rank, value: ALL_SOULS_EVENING_RANK };
}

/**
 * Demain vu de la veille (l. 294-320). Règles : VAR n. 58 ; CR n. 13, 30a, 34 (à vérifier). Le 1er novembre, DO abaisse le
 * sanctoral du 2 sans regarder lequel : quand le 2 est un dimanche, les défunts sont au 3 (T9), et rien n'est noté.
 */
function restrictNextDay(sanctoral: OccurrenceSide, input: OccurrenceInput): EveningRestriction | null {
  const eve = readCivilDate(input);
  if (eve.month === 11 && eve.day === 1) {
    const lowered = lowerAllSouls(sanctoral);
    if (!isAllSouls(sanctoral)) return { ruleId: null, sanctoral: lowered };
    const decision = confirmAllSoulsWithoutFirstVespers(input.decisions);
    return { ruleId: 'concurrence.eve-of-all-souls', sanctoral: lowered, decision };
  }
  if (eve.month === 12 && eve.day === 23) {
    return { ruleId: 'concurrence.eve-of-christmas-vigil', sanctoral: EMPTY_SIDE };
  }
  return null;
}

/** Féries du 7 au 12 janvier : écrites au sanctoral, elles gardent leurs secondes Vêpres (l. 338). */
function isEpiphanyWeek({ month, day }: CivilDate): boolean {
  return month === 1 && day > 6 && day < 13;
}

/** Vigile de S. Laurent, 9 août (l. 329). */
const isLaurenceVigil = ({ file }: OccurrenceSide): boolean => /08-09/.test(file ?? '');

/**
 * La vigile de S. Laurent garde ses IIes Vêpres (l. 328-330 ; confirmation `laurenceVigilSecondVespers`). Le samedi n'est
 * pas une question (Vêpres du dimanche), ni le dimanche (vigile omise).
 */
function noteLaurenceVigil(sanctoral: OccurrenceSide, { decisions, dayOfWeek }: OccurrenceInput): void {
  if (dayOfWeek === 0 || dayOfWeek === 6) return;
  const { decision } = confirmWithTrace(
    'laurenceVigilSecondVespers',
    'secondes Vêpres gardées',
    decisions,
    (value) => value,
  );
  const parameters = { file: describeSide(sanctoral) };
  recordStep(decisions.recorder, 'concurrence.laurence-vigil-keeps-vespers', parameters, decision);
}

/** Aujourd'hui, vu à Vêpres (l. 324-355). Règles : CR n. 27, 34, 108 ; VAR n. 58 (à vérifier). */
function restrictSameDay(state: OccurrenceState, input: OccurrenceInput): EveningRestriction | null {
  const { sanctoral, temporal } = state;
  if (/vigilia/i.test(readSideLine(sanctoral))) {
    if (!isLaurenceVigil(sanctoral)) {
      return { ruleId: 'concurrence.vigil-ends-before-vespers', sanctoral: EMPTY_SIDE };
    }
    noteLaurenceVigil(sanctoral, input);
  }
  const isLow = sanctoral.value < SECOND_VESPERS_RANK && readSideLine(temporal) !== '';
  if (isLow && !isEpiphanyWeek(input.date)) {
    const ruleId = sanctoral.rank === null ? null : 'concurrence.low-rank-ends-before-vespers';
    return { ruleId, sanctoral: EMPTY_SIDE };
  }
  if (input.date.month === 11 && isAllSouls(sanctoral) && input.dayOfWeek === 6) {
    return { ruleId: 'concurrence.all-souls-on-saturday', sanctoral: lowerAllSouls(sanctoral) };
  }
  return null;
}

/**
 * Sanctoral du soir (l. 294-359). Rien n'est noté s'il n'y a pas d'office des saints.
 * @param state État de départ de l'occurrence.
 * @param input Contexte de l'occurrence, avec son moment.
 */
export function restrictEveningSanctoral(state: OccurrenceState, input: OccurrenceInput): OccurrenceState {
  const kind = input.moment?.kind;
  if (state.sanctoral.file === null || (kind !== 'eve' && kind !== 'second-vespers')) return state;
  const restriction =
    kind === 'eve' ? restrictNextDay(state.sanctoral, input) : restrictSameDay(state, input);
  if (restriction === null) return state;
  const { ruleId, sanctoral, decision = null } = restriction;
  const parameters = { file: describeSide(state.sanctoral) };
  if (ruleId !== null) recordStep(input.decisions.recorder, ruleId, parameters, decision);
  return { ...state, sanctoral };
}
