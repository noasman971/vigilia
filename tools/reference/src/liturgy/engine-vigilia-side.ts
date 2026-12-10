/**
 * Côté Vigilia branché sur le moteur (`@vigilia/liturgy-engine`), pour la comparaison liturgique
 * (ADR 0008, section 8.3).
 *
 * Lot P07 : la clé `temporal` (office et messe). Lot P09 : les candidats du calendrier (transferts,
 * temporal, sanctoral) sont calculés chaque jour, pour l'office (Laudes) et pour la messe, sous les
 * réglages de la passe : leurs décisions passent dans les traces (jours de désaccord, attribution).
 * Aucune clé nouvelle : le gagnant est au lot P10. Le nombre de messes d'un jour dépend du gagnant
 * (lot P12) : d'ici là, ce côté reprend les numéros de messe de l'oracle (`borrowsMassNumbers`), et
 * seules les familles de `FAMILIES_WITH_BORROWED_MASS_NUMBERS` (`vigilia-side.ts`) peuvent être
 * actives à la messe.
 */
import type { CalendarData, TextDomain } from '@vigilia/content-schema';
import {
  computeCalendarCandidates,
  computeTemporalKey,
  createExplanationRecorder,
  listAppliedDecisions,
  parseCivilDate,
  parseEngineSettings,
} from '@vigilia/liturgy-engine';
import type { AppliedDecisionTrace, VigiliaSettings, VigiliaSide } from './vigilia-side.ts';

/**
 * Décisions consultées par le calendrier d'un jour, dans un domaine, sous les réglages de la passe.
 * @throws RangeError si la date n'est pas acceptée ; Error si les réglages sont inconnus.
 */
function traceCalendar(
  data: CalendarData,
  date: string,
  domain: TextDomain,
  settings: VigiliaSettings,
): AppliedDecisionTrace[] {
  const context = { settings: parseEngineSettings(settings), recorder: createExplanationRecorder() };
  computeCalendarCandidates(parseCivilDate(date), domain, data, context);
  return listAppliedDecisions(context.recorder).map((decision) => ({
    decisionId: decision.decisionId,
    option: decision.option,
    outcomes: decision.outcomes,
    optionsDisagree: decision.optionsDisagree,
  }));
}

/**
 * Côté Vigilia du moteur : clé `temporal` calculée, candidats du calendrier (traces des décisions),
 * numéros de messe empruntés à l'oracle.
 * @param data Instantané du calendrier (base de contenu au schéma 2).
 * @throws Error (à l'appel de `planMass`) si les numéros de messe de l'oracle ne sont pas passés.
 */
export function createEngineVigiliaSide(data: CalendarData): VigiliaSide {
  return {
    description:
      "moteur (clé temporal, lot P07 ; candidats du calendrier, lot P09 ; numéros de messe de l'oracle)",
    borrowsMassNumbers: true,
    computeDay: (date, settings) => ({
      keys: { temporal: computeTemporalKey(parseCivilDate(date), 'horas') },
      appliedDecisions: traceCalendar(data, date, 'horas', settings),
    }),
    planMass: (date, settings, referenceMassNumbers) => {
      if (referenceMassNumbers === undefined || referenceMassNumbers.length === 0) {
        throw new Error(`Côté Vigilia : numéros de messe de l'oracle absents le ${date}.`);
      }
      const temporal = computeTemporalKey(parseCivilDate(date), 'missa');
      // Les candidats ne dépendent pas du numéro de la messe : leurs traces vont à la première.
      const traces = traceCalendar(data, date, 'missa', settings);
      return referenceMassNumbers.map((massNumber, index) => ({
        massNumber,
        keys: { temporal },
        appliedDecisions: index === 0 ? traces : [],
      }));
    },
    composeMass: () => ({}),
  };
}
