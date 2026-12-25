// Office d'une heure sur un instantané de test (lot L6) : `computeHourOffice`, politique de fidélité par défaut.
import { computeHourOffice } from '../../src/concurrence/hour-office.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import type { HourOffice, OfficeHour } from '../../src/office/office-types.ts';
import { createTestCalendarData, type TestCalendarEntry, type TestCalendarInput } from './calendar-data.ts';
import type { CalendarDaySettings } from './calendar-day.ts';
import { CLASS_COMMENT } from './liturgical-day.ts';

/** Saints du calendrier, chacun au jour que dit son nom de fichier (« Sancti/07-08cc » : 8 juillet). */
export function saintsOf(...files: readonly string[]): TestCalendarEntry[] {
  return files.map((file) => ({ monthDay: /\d\d-\d\d/.exec(file)?.[0] ?? '', file }));
}

/**
 * Office d'une heure.
 * @param date Date « AAAA-MM-JJ ».
 * @param hour Heure.
 * @param input Instantané de test.
 * @param settings Politique et options imposées.
 */
export function computeTestHour(
  date: string,
  hour: OfficeHour,
  input: TestCalendarInput,
  settings: Omit<CalendarDaySettings, 'domain'> = {},
): HourOffice {
  const data = createTestCalendarData({ ...input, comment: { ...CLASS_COMMENT, ...input.comment } });
  const { policy = 'divinum-officium', overrides = {} } = settings;
  return computeHourOffice(parseCivilDate(date), hour, data, { policy, overrides });
}

/** Règles notées dans l'explication, dans l'ordre. */
export const listOfficeRules = (office: HourOffice): string[] =>
  office.explanation.steps.map((step) => step.ruleId);
