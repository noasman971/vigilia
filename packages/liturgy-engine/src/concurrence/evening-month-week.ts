// Semaine du mois que DO garde le soir, d'après horascommon.pl (`occurrence`, `concurrence`, `setsecondcol`, l. 1660-1678)
// et SetupString.pl (`officestring`, l. 860-917) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium).
// Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * `$monthday` de DO, à Vêpres et à Complies (phase 5, lot L7 ; `docs/office.md`, section 3.4). DO n'a pas de semaine du
 * mois propre à l'heure : c'est ce que laisse la **dernière** lecture d'un fichier qui en a une. Le soir, il lit des
 * offices des deux jours ; 322 soirs de 2020 à 2050, la semaine gardée n'est donc pas celle de l'office. Aucun texte latin
 * n'en change : « hieme » (`tempore`), seule condition qui la lit, n'est dans aucun texte des Vêpres ni de Complies.
 *
 * Ici, les lectures sont rangées de la plus récente à la plus ancienne ; la première dont le fichier a une semaine donne
 * le jour lu.
 */
import type { FileId } from '@vigilia/content-schema';
import { usesMonthWeek } from '../calendar/office-string.ts';

/** Jour dont la semaine est lue : le jour civil, ou le lendemain (`$flag`). */
export type MonthWeekDay = 'today' | 'tomorrow';

/** Offices que DO lit le soir. */
export type EveningReadings = {
  /** Écriture courante, commun, mémoire retenue (`$commemoratio`) après la préséance. */
  readonly scriptureFile: FileId | null;
  readonly communeFile: FileId | null;
  readonly retained: FileId | null;
  /** La mémoire retenue est le lendemain (`$cvespera` vaut 1). */
  readonly isRetainedNextDay: boolean;
  readonly winnerFile: FileId;
  /** L'office est celui du lendemain (`$vespera` vaut 1). */
  readonly isNextDay: boolean;
  /** Mémoires du lendemain, puis du jour, relues par les filtres. */
  readonly nextDayMemories: readonly FileId[];
  readonly dayMemories: readonly FileId[];
  /** Temporal de chaque jour (`$tname`), même s'il ne l'emporte pas. */
  readonly temporalFile: FileId | null;
  readonly nextTemporalFile: FileId | null;
};

/** Lectures du soir, de la dernière à la première. */
function listReadings(
  readings: EveningReadings,
): { readonly file: FileId | null; readonly day: MonthWeekDay }[] {
  const { isNextDay, isRetainedNextDay } = readings;
  return [
    { file: readings.scriptureFile, day: 'today' },
    { file: readings.communeFile, day: 'today' },
    { file: readings.retained, day: isRetainedNextDay ? 'tomorrow' : 'today' },
    { file: readings.winnerFile, day: isNextDay ? 'tomorrow' : 'today' },
    ...readings.nextDayMemories.map((file) => ({ file, day: 'tomorrow' as const })),
    ...readings.dayMemories.map((file) => ({ file, day: 'today' as const })),
    { file: readings.temporalFile, day: 'today' },
    { file: readings.nextTemporalFile, day: 'tomorrow' },
  ];
}

/**
 * Jour dont DO garde la semaine du mois, ou `null` s'il n'en a lu aucune.
 * @param readings Offices lus le soir.
 */
export function findLastMonthWeekDay(readings: EveningReadings): MonthWeekDay | null {
  const last = listReadings(readings).find(({ file }) => file !== null && usesMonthWeek(file));
  return last?.day ?? null;
}
