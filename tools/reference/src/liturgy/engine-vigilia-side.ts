/**
 * Côté Vigilia branché sur le moteur (`@vigilia/liturgy-engine`), pour la comparaison liturgique
 * (ADR 0008, section 8.3).
 *
 * Lot P07 : seule la clé `temporal` (office et messe) est calculée. Le nombre de messes d'un jour
 * dépend du gagnant (règle « multiple » ou « celebranda aut », lot P12) : d'ici là, ce côté reprend
 * les numéros de messe de l'oracle (`borrowsMassNumbers`), et seules les familles de
 * `FAMILIES_WITH_BORROWED_MASS_NUMBERS` (`vigilia-side.ts`) peuvent être actives à la messe. Aucune
 * décision n'est consultée par les dates.
 */
import { computeTemporalKey, parseCivilDate } from '@vigilia/liturgy-engine';
import type { VigiliaSide } from './vigilia-side.ts';

/**
 * Côté Vigilia du moteur : clé `temporal` calculée, numéros de messe empruntés à l'oracle.
 * @throws Error (à l'appel de `planMass`) si les numéros de messe de l'oracle ne sont pas passés.
 */
export function createEngineVigiliaSide(): VigiliaSide {
  return {
    description: "moteur (clé temporal, lot P07 ; numéros de messe de l'oracle)",
    borrowsMassNumbers: true,
    computeDay: (date) => ({
      keys: { temporal: computeTemporalKey(parseCivilDate(date), 'horas') },
      appliedDecisions: [],
    }),
    planMass: (date, _settings, referenceMassNumbers) => {
      if (referenceMassNumbers === undefined || referenceMassNumbers.length === 0) {
        throw new Error(`Côté Vigilia : numéros de messe de l'oracle absents le ${date}.`);
      }
      const temporal = computeTemporalKey(parseCivilDate(date), 'missa');
      return referenceMassNumbers.map((massNumber) => ({
        massNumber,
        keys: { temporal },
        appliedDecisions: [],
      }));
    },
    composeMass: () => ({}),
  };
}
