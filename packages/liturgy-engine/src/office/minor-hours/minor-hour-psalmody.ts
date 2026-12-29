/** Psaumes d'une petite heure ou de Complies, avec leur antienne (`docs/office.md`, section 4.1). */
import type { HourAbsence, PsalmAssignment } from '../office-types.ts';
import { selectMinorHourAntiphon } from './minor-hour-antiphon.ts';
import type { MinorHourContext, PsalterHour } from './minor-hour-context.ts';
import { selectMinorHourPsalms } from './minor-hour-psalms.ts';

/**
 * Antienne et psaumes de Prime, Tierce, Sexte, None ou Complies. L'antienne se redit après le dernier psaume.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 * @returns L'antienne et ses psaumes, ou l'absence de leur liste au psautier.
 */
export function selectMinorHourPsalmody(
  context: MinorHourContext,
  hour: PsalterHour,
): PsalmAssignment | HourAbsence {
  const list = selectMinorHourPsalms(context, hour);
  return 'kind' in list ? list : { antiphon: selectMinorHourAntiphon(context, hour), ...list };
}
