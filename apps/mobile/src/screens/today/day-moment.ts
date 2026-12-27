/** Ce que l'accueil propose selon l'heure du téléphone. Pur. */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import { chooseAngelus, findAngelusPrayer } from '../../devotions/angelus.ts';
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

/** Le texte à dire à l'heure de l'angélus est dans l'app : au temps pascal seulement, le Regina cæli. */
export const hasAngelusText = (date: string): boolean => findAngelusPrayer(chooseAngelus(date)) !== null;

/** L'heure de l'office du moment, telle que la rend `useHourLink`. */
type HourLink = {
  readonly name: string;
  readonly address: ReturnType<typeof writeHourAddress>;
};

/**
 * Premier bouton de l'accueil : la prière du matin, l'heure du moment à midi, Complies le soir.
 * @param hasFrench Vrai : la bibliothèque a les prières en français, angélus compris.
 */
export function selectFirstPrayer(phoneHour: number, date: string, now: HourLink, hasFrench = false) {
  const moment = findDayMoment(phoneHour);
  if (hasFrench) {
    if (moment === 'midi')
      return {
        label: 'L’angélus',
        address: { pathname: '/oraison/[id]', params: { id: 'angelus' } },
      } as const;
    return moment === 'matin'
      ? ({
          label: 'Prière du matin',
          address: { pathname: '/moment/[id]', params: { id: 'matin' } },
        } as const)
      : ({ label: 'Prière du soir', address: { pathname: '/moment/[id]', params: { id: 'soir' } } } as const);
  }
  if (moment === 'matin') return { label: 'Prière du matin', address: '/priere/matin' } as const;
  if (moment === 'midi') return { label: now.name, address: now.address } as const;
  const hour = selectNightHour(phoneHour);
  return { label: nameHour(hour), address: writeHourAddress(date, hour) } as const;
}
