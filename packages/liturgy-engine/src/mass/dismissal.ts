// Renvoi et dernier Évangile, d'après missa/propers.pl de Divinum Officium (`itemissaest`, l. 1244-1261 ;
// `CheckUltimaEv`, l. 1212-1215 ; `Ultimaev`, l. 1275-1311) (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Fin de la messe (lot P12 ; `docs/messe.md`, « Renvoi et dernier Évangile »). Renvoi : « Ite, missa
 * est », avec « alleluia » dans l'octave de Pâques, « Requiescant in pace » aux messes des défunts,
 * « Benedicamus Domino » si la règle le dit (Jeudi saint, messe du soir). Les branches de `$solemn`
 * (Fête-Dieu suivie de la procession après une messe solennelle) sont hors de la phase 2 : messe basse.
 * Dernier Évangile : l'Initium de S. Jean (`Ultimaev` le rend toujours en 1960), sauf « no Ultima
 * Evangelium » ; point de décision `palmSundayLastGospel` aux Rameaux. Règles : CR n. 507, 509, 510
 * (à vérifier).
 */
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { MassFormulary } from './mass-formularies.ts';

/** Renvoi d'une messe (clé de l'oracle). */
export type MassDismissal = 'ite' | 'ite-alleluia' | 'benedicamus' | 'requiescant';

/** Dernier Évangile : Initium de S. Jean, ou propre (Rameaux, messe sans procession, n. 509). */
export type LastGospel = 'Initium' | 'Proprium';

/**
 * Renvoi (`itemissaest`, l. 1251-1260).
 * @param formulary Formulaire de la messe.
 */
export function selectDismissal(formulary: MassFormulary): MassDismissal {
  const dismissal: MassDismissal = /Pasc0/i.test(formulary.input.week)
    ? 'ite-alleluia'
    : formulary.isRequiem
      ? 'requiescant'
      : matchesRule(formulary.rule, /^\s*Benedicamus Domino\s*$/im)
        ? 'benedicamus'
        : 'ite';
  recordStep(formulary.input.decisions.recorder, 'mass.dismissal', { mass: formulary.massNumber, dismissal });
  return dismissal;
}

/** Dimanche des Rameaux : formulaire `Tempora/Quad6-0` (`Quad6-0r` en 1960). */
function isPalmSunday(formulary: MassFormulary): boolean {
  return /^Tempora\/Quad6-0/.test(formulary.file ?? '');
}

/** Dernier Évangile de DO, puis `palmSundayLastGospel` aux Rameaux. */
function decideLastGospel(formulary: MassFormulary): {
  gospel: LastGospel | null;
  decision: AppliedDecision | null;
} {
  const doGospel: LastGospel | null = matchesRule(formulary.rule, /no Ultima Evangelium/i) ? null : 'Initium';
  if (!isPalmSunday(formulary)) return { gospel: doGospel, decision: null };
  const outcomes = {
    do: () => doGospel,
    'proper-without-procession': (): LastGospel | null => 'Proprium',
  };
  const describe = (gospel: LastGospel | null) => gospel ?? 'aucun';
  const decided = decideWithTrace('palmSundayLastGospel', outcomes, formulary.input.decisions, describe);
  return { gospel: decided.value, decision: decided.decision };
}

/**
 * Dernier Évangile, ou `null` s'il est omis.
 * @param formulary Formulaire de la messe.
 */
export function selectLastGospel(formulary: MassFormulary): LastGospel | null {
  const { gospel, decision } = decideLastGospel(formulary);
  const parameters = { mass: formulary.massNumber, gospel: gospel ?? 'aucun' };
  recordStep(formulary.input.decisions.recorder, 'mass.last-gospel', parameters, decision);
  return gospel;
}
