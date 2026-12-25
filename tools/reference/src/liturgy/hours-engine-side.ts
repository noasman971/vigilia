/**
 * Côté Vigilia des heures, branché sur le moteur (phase 5 ; ADR 0010, section 6). Une fonction de lecture par
 * lot : elle rend les clés qu'il calcule, sous leur nom court (`hours-keys.ts`) et dans la forme que `read` donne à
 * l'oracle. Ajouter une clé : `tools/reference/README.md`, « Activer une clé ».
 *
 * - Lot L6 : `winner`, `rank`, `side`, `commune`, `dayOfWeek`, `laudsScheme`, à toute heure.
 * - Lot L7 : `color`, `week` et `monthWeek`, à toute heure ; `scripture`, à Matines ; `concurrent`, à Vêpres et à
 *   Complies ; `commemorations`, à Laudes et à Vêpres.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import {
  isDecisionOfTheHours,
  parseCivilDate,
  parseEngineSettings,
  type HourOffice,
  type RubricDecisionId,
} from '@vigilia/liturgy-engine';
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

const normalizeFile = (file: FileId | null): string | null =>
  file === null ? null : normalizeFileName(file);

/** Lot L7 : couleur, semaines, Écriture de Matines, autre office du soir, mémoires dites à Laudes et à Vêpres. */
function readDayAndMemories(office: HourOffice): VigiliaHourValues {
  const { hour, color, week, monthWeek, scriptureFile, concurrent, commemorations } = office;
  const isEvening = hour === 'vespers' || hour === 'compline';
  return {
    color: color?.color ?? null,
    week,
    monthWeek,
    ...(hour === 'matins' && { scripture: normalizeFile(scriptureFile) }),
    ...(isEvening && { concurrent: normalizeFile(concurrent?.file ?? null) }),
    ...((hour === 'lauds' || hour === 'vespers') && { commemorations: commemorations.map(({ id }) => id) }),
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
 * Décisions d'un jour : celles de l'office à Laudes. Décisions d'une heure : celles que les heures seules consultent
 * (concurrence, semaine du mois, mémoires du soir), lues à cette heure même ; elles n'expliquent aucun écart d'une autre
 * heure. Les autres décisions des Vêpres sont celles du lendemain : le comparateur les joint lui-même, pour un écart du
 * soir seulement (`listAttributionDates`).
 * @param data Instantané du calendrier de la base comparée.
 */
export function createEngineHoursSide(data: CalendarData): HoursVigiliaSide {
  const compute = (date: string, hour: HourId, settings: VigiliaSettings): HourOffice =>
    computeHourOffice(parseCivilDate(date), hour, data, parseEngineSettings(settings));
  return {
    label: 'moteur de Vigilia, heures (lots L6 et L7)',
    computeHour: (date, hour, settings) => {
      const office = compute(date, hour, settings);
      return { ...readOfficeChoice(office, data), ...readDayAndMemories(office) };
    },
    listDayDecisions: (date, settings) => toTraces(compute(date, 'lauds', settings)),
    listHourDecisions: (date, hour, settings) =>
      toTraces(compute(date, hour, settings)).filter(({ decisionId }) =>
        isDecisionOfTheHours(decisionId as RubricDecisionId),
      ),
  };
}
