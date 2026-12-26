/** Ce que l'accueil propose selon l'heure du téléphone. Pur. */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import { findDayMoment } from '../../gravures/choose-gravure.ts';
import { formatHourAddress, nameHour } from '../office/hours.ts';

/** Le soir et la nuit : « Bonsoir », et les prières du soir. */
export function isEvening(phoneHour: number): boolean {
  const moment = findDayMoment(phoneHour);
  return moment === 'soir' || moment === 'nuit';
}

/** Adresse d'une heure de l'office, à une date. */
export const writeHourAddress = (date: string, hour: OfficeHour) =>
  ({ pathname: '/office', params: { date, heure: formatHourAddress(hour) } }) as const;

/** Heure qui finit la journée : Complies ; passé minuit, les Matines du nouveau jour. */
export const selectNightHour = (phoneHour: number): OfficeHour =>
  isEvening(phoneHour) && phoneHour < 12 ? 'matins' : 'compline';

/** Premier bouton de l'accueil : la prière du matin, l'angélus à midi, Complies le soir. */
export function selectFirstPrayer(phoneHour: number, date: string) {
  const moment = findDayMoment(phoneHour);
  if (moment === 'matin') return { label: 'Prière du matin', address: '/prieres' } as const;
  if (moment === 'midi') return { label: 'L’angélus', address: '/angelus' } as const;
  const hour = selectNightHour(phoneHour);
  return { label: nameHour(hour), address: writeHourAddress(date, hour) } as const;
}
