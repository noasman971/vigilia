// Oraison du couronnement un dimanche des Missions, d'après missa/propers.pl de Divinum Officium
// (`oratio`, l. 236-255 : *sub unica* du dimanche des Missions et oraison du pape ; l. 311-324 :
// `commemoratio('propagatione')`) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la
// licence : THIRD_PARTY_LICENSES.md.
/**
 * Forme de l'oraison de la Propagation de la foi à une messe du dimanche des Missions (relecture de P13,
 * second tour ; `docs/messe.md`, « Composition des propres », règle 7). Un autre jour : `null`. Sinon,
 * l'issue de `missionSundayCollect`, sauf si l'oraison du couronnement est dite sous `sub-unica` : deux
 * oraisons seraient alors jointes *sub unica* (n. 449 et 453), contre n. 445. Point de décision
 * `coronationOnMissionSunday` (latent) : `do` garde la forme de DO (oraison du pape jointe, Propagation
 * dite en mémoire, code 10 de `setcc`) ; `coronation-only` omet la Propagation (n. 445 et ordre de
 * n. 444c). Le plan décide avant les mémoires ; la composition lit la forme retenue. Le 20 octobre un
 * dimanche, la ligne T17 n'est pas reprise : la table des transferts reste celle de `sub-unica`.
 * Règles : CR n. 444, 445, 449, 453 (à vérifier).
 */
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { isMissionSunday } from '../calendar/day-transfers.ts';
import type { PropagationForm } from '../commemorations/mass-commemorations.ts';
import type { DayInDomain } from '../compute-day.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { MassCoronation } from './coronation.ts';
import type { MassFormulary } from './mass-formularies.ts';

const describePropagation = (form: PropagationForm): string => {
  if (form === 'commemoration') return 'Propagation de la foi dite en mémoire';
  return form === 'omitted' ? 'Propagation de la foi omise' : 'Propagation de la foi jointe';
};

/**
 * Forme de la Propagation de la foi à cette messe, ou `null` hors du dimanche des Missions.
 * @param day Jour de la messe (issue de `missionSundayCollect` dans ses candidats).
 * @param formulary Formulaire de la messe (date, numéro, carnet).
 * @param coronation Oraison du couronnement de cette messe, ou `null`.
 */
export function decidePropagationForm(
  day: DayInDomain,
  formulary: MassFormulary,
  coronation: MassCoronation | null,
): PropagationForm | null {
  const collect = day.candidates.transfer.missionSunday?.collect ?? null;
  if (collect === null || !isMissionSunday(formulary.input.date)) return null;
  if (collect !== 'sub-unica' || coronation === null) return collect;
  const outcomes = {
    do: (): PropagationForm => 'commemoration',
    'coronation-only': (): PropagationForm => 'omitted',
  };
  const { decisions } = formulary.input;
  const decided = decideWithTrace('coronationOnMissionSunday', outcomes, decisions, describePropagation);
  const parameters = { mass: formulary.massNumber, propagation: describePropagation(decided.value) };
  recordStep(decisions.recorder, 'mass.coronation-mission-sunday', parameters, decided.decision);
  return decided.value;
}
