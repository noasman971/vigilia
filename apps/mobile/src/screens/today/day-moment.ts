/** Ce que l'accueil propose selon l'heure du téléphone. Pur. */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import { chooseAngelus } from '../../devotions/angelus.ts';
import { findDayMoment } from '../../gravures/choose-gravure.ts';
import { DEFAULT_BOOK, LITTLE_OFFICE_ADDRESS, type OfficeBook } from '../../liturgy/office-book.ts';
import { formatHourAddress } from '../office/hours.ts';

/** Le soir et la nuit : « Bonsoir », et les prières du soir. */
export function isEvening(phoneHour: number): boolean {
  const moment = findDayMoment(phoneHour);
  return moment === 'soir' || moment === 'nuit';
}

/** Adresse d'une heure de l'office, à une date. Sans autre demande, celle de l'office du jour. */
export const writeHourAddress = (date: string, hour: OfficeHour, book: OfficeBook = DEFAULT_BOOK) => {
  const livre = book === 'little-office' ? { livre: LITTLE_OFFICE_ADDRESS } : {};
  return { pathname: '/office', params: { date, heure: formatHourAddress(hour), ...livre } } as const;
};

/** Heure qui finit la journée : Complies ; passé minuit, les Matines du nouveau jour. */
export const selectNightHour = (phoneHour: number): OfficeHour =>
  isEvening(phoneHour) && phoneHour < 12 ? 'matins' : 'compline';

/** La prière qui se dit le matin, à midi et le soir. */
export type AngelusName = 'Angélus' | 'Regina cæli';

/** Son écran choisit le même texte, d'après le même jour. */
export const ANGELUS_ADDRESS = '/angelus';

/**
 * Nom de cette prière aujourd'hui : au temps pascal, le *Regina cæli*, que l'app a toujours ; sinon l'Angélus.
 * @param today Aujourd'hui, et non le jour choisi : cette prière se dit maintenant.
 * @returns `null` si le texte de l'Angélus n'est pas dans l'app.
 */
export function selectAngelus(today: string, hasAngelusText: boolean): AngelusName | null {
  if (chooseAngelus(today) === 'regina-caeli') return 'Regina cæli';
  return hasAngelusText ? 'Angélus' : null;
}

/** Vrai : le *Regina cæli* a sa tuile. À midi, le premier bouton y mène déjà. */
export const hasReginaTile = (angelus: AngelusName | null, phoneHour: number): boolean =>
  angelus === 'Regina cæli' && findDayMoment(phoneHour) !== 'midi';

/** L'heure de l'office du moment, telle que la rend `useHourLink`. */
type HourLink = {
  readonly name: string;
  readonly address: ReturnType<typeof writeHourAddress>;
};

/**
 * Premier bouton de l'accueil : la prière du matin, l'angélus à midi, la prière du soir.
 * @param angelus `null` : l'app n'en a pas le texte. À midi, l'heure de l'office du moment le remplace.
 */
export function selectFirstPrayer(phoneHour: number, now: HourLink, angelus: AngelusName | null) {
  const moment = findDayMoment(phoneHour);
  if (moment === 'midi') {
    if (angelus === null) return { label: now.name, address: now.address } as const;
    return { label: angelus === 'Angélus' ? 'L’angélus' : angelus, address: ANGELUS_ADDRESS } as const;
  }
  return moment === 'matin'
    ? ({ label: 'Prière du matin', address: { pathname: '/moment/[id]', params: { id: 'matin' } } } as const)
    : ({ label: 'Prière du soir', address: { pathname: '/moment/[id]', params: { id: 'soir' } } } as const);
}
