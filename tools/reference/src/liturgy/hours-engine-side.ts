/**
 * Côté Vigilia des heures, branché sur le moteur (phase 5 ; ADR 0010, section 6). Une fonction de lecture par
 * lot : elle rend les clés qu'il calcule, sous leur nom court (`hours-keys.ts`) et dans la forme que `read` donne à
 * l'oracle. Ajouter une clé : `tools/reference/README.md`, « Activer une clé ».
 *
 * - Lot L6 : `winner`, `rank`, `side`, `commune`, `dayOfWeek`, `laudsScheme`, à toute heure.
 *
 * `week`, `monthWeek`, `color`, `concurrent`, `scripture` et `commemorations` attendent le lot L7 : le moteur en
 * remplit déjà quelques-uns, mais une clé non active n'est pas rendue ici.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { parseCivilDate, parseEngineSettings, type HourOffice } from '@vigilia/liturgy-engine';
// Lot L6 : `src/index.ts` du moteur est un fichier commun, complété à la fusion (comme les lots L3 à L5).
import { computeHourOffice } from '../../../../packages/liturgy-engine/src/concurrence/hour-office.ts';
import { isLatinFile } from '../../../../packages/liturgy-engine/src/data/domain-fallback.ts';
import { resolveCommuneFile } from '../../../../packages/liturgy-engine/src/office/texts/office-day.ts';
import type { HourId } from './hours-keys.ts';
import type { HoursVigiliaSide, VigiliaHourValues } from './hours-comparison.ts';
import { normalizeFileName } from './normalize-liturgy.ts';
import type { AppliedDecisionTrace, VigiliaSettings } from './vigilia-side.ts';

/** Fichier du commun, forme pascale comprise (`Commune/C2p`), comme `$commune`. */
function readCommuneFile({ commune, week }: HourOffice, data: CalendarData): string | null {
  if (commune === null) return null;
  const files = { hasFile: (_domain: string, file: FileId) => isLatinFile(data, 'horas', file) };
  return normalizeFileName(resolveCommuneFile(commune, /Pasc/.test(week), files).file);
}

/** Lot L6 : quel office, de quel côté, avec quel commun, sous quel schéma de Laudes. */
function readOfficeChoice(office: HourOffice, data: CalendarData): VigiliaHourValues {
  return {
    winner: normalizeFileName(office.file),
    rank: office.rank,
    side: office.side,
    commune: readCommuneFile(office, data),
    dayOfWeek: office.dayOfWeek,
    laudsScheme: office.laudsScheme,
  };
}

/** Décisions d'un office, dans la forme du comparateur. */
function toTraces({ explanation }: HourOffice): AppliedDecisionTrace[] {
  return explanation.decisions.map(({ decisionId, option, outcomes, optionsDisagree }) => ({
    decisionId,
    option,
    outcomes,
    optionsDisagree,
  }));
}

/**
 * Crée le côté Vigilia des heures.
 *
 * Décisions d'un jour : celles de l'office à Laudes. Le comparateur y joint celles du lendemain pour un écart du
 * soir (`listAttributionDates`). Une décision que la concurrence seule consulterait (lot L7) s'ajoutera ici.
 * @param data Instantané du calendrier de la base comparée.
 */
export function createEngineHoursSide(data: CalendarData): HoursVigiliaSide {
  const compute = (date: string, hour: HourId, settings: VigiliaSettings): HourOffice =>
    computeHourOffice(parseCivilDate(date), hour, data, parseEngineSettings(settings));
  return {
    label: 'moteur de Vigilia, heures (lot L6)',
    computeHour: (date, hour, settings) => readOfficeChoice(compute(date, hour, settings), data),
    listDayDecisions: (date, settings) => toTraces(compute(date, 'lauds', settings)),
  };
}
