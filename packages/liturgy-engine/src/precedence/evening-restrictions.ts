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
 *   sauf celle du 9 août ; un office de rang inférieur à 2 non plus, s'il y a un office du temps, **sauf du 7 au
 *   12 janvier** ; l'office des défunts finit après None quand le 2 novembre est un samedi.
 *
 * Le saint ôté laisse ses mémoires (`@commemoentries`). Non porté : les branches des autres rubriques, et
 * `$caller` (heures appelées par une autre).
 */
import type { CivilDate } from '../dates/civil-date.ts';
import { readCivilDate } from '../calendar/office-string.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { RuleId } from '../explanation/rule-catalogue.ts';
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

/** Restriction : règle notée, et ce qui reste du sanctoral. */
type EveningRestriction = { readonly ruleId: RuleId; readonly sanctoral: OccurrenceSide };

/** Office des défunts hors de ses heures : rang 1, ligne vide (`$srank = ''`) ; fichier et titre restent. */
function lowerAllSouls(side: OccurrenceSide): OccurrenceSide {
  const rank = side.rank === null ? null : { ...side.rank, line: '' };
  return { ...side, rank, value: ALL_SOULS_EVENING_RANK };
}

/** Demain vu de la veille (l. 294-320). Règles : VAR n. 58 ; CR n. 30a (à vérifier). */
function restrictNextDay(sanctoral: OccurrenceSide, eve: CivilDate): EveningRestriction | null {
  if (eve.month === 11 && eve.day === 1) {
    return { ruleId: 'concurrence.eve-of-all-souls', sanctoral: lowerAllSouls(sanctoral) };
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

/** Aujourd'hui, vu à Vêpres (l. 324-355). Règles : CR n. 27, 34, 108 ; VAR n. 58 (à vérifier). */
function restrictSameDay(state: OccurrenceState, input: OccurrenceInput): EveningRestriction | null {
  const { sanctoral, temporal } = state;
  const line = readSideLine(sanctoral);
  if (/vigilia/i.test(line) && !/08-09/.test(sanctoral.file ?? '')) {
    return { ruleId: 'concurrence.vigil-ends-before-vespers', sanctoral: EMPTY_SIDE };
  }
  const isLow = sanctoral.value < SECOND_VESPERS_RANK && readSideLine(temporal) !== '';
  if (isLow && !isEpiphanyWeek(input.date)) {
    return { ruleId: 'concurrence.low-rank-ends-before-vespers', sanctoral: EMPTY_SIDE };
  }
  const isAllSouls = input.date.month === 11 && /Omnium Fidelium defunctorum/i.test(line);
  if (isAllSouls && input.dayOfWeek === 6) {
    return { ruleId: 'concurrence.all-souls-on-saturday', sanctoral: lowerAllSouls(sanctoral) };
  }
  return null;
}

/**
 * Sanctoral du soir (l. 294-359). Rien n'est noté s'il n'y a pas de saint.
 * @param state État de départ de l'occurrence.
 * @param input Contexte de l'occurrence, avec son moment.
 */
export function restrictEveningSanctoral(state: OccurrenceState, input: OccurrenceInput): OccurrenceState {
  const kind = input.moment?.kind;
  if (state.sanctoral.file === null || (kind !== 'eve' && kind !== 'second-vespers')) return state;
  const restriction =
    kind === 'eve' ? restrictNextDay(state.sanctoral, readCivilDate(input)) : restrictSameDay(state, input);
  if (restriction === null) return state;
  const parameters = { file: describeSide(state.sanctoral) };
  recordStep(input.decisions.recorder, restriction.ruleId, parameters);
  return { ...state, sanctoral: restriction.sanctoral };
}
