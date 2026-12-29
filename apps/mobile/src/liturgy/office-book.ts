/** Livres de l'écran Office : l'office du jour, et le Petit Office de la Sainte Vierge. Pur. */
import type { ComposedHour } from '@vigilia/liturgy-engine';

/** Livre où une heure se lit, nommé comme le moteur nomme son office. */
export type OfficeBook = ComposedHour['office']['kind'];

/** Le livre ouvert tant que personne n'en demande un autre. */
export const DEFAULT_BOOK: OfficeBook = 'day';

const OFFICE_BOOKS: readonly OfficeBook[] = ['day', 'little-office'];

export const isOfficeBook = (value: unknown): value is OfficeBook =>
  OFFICE_BOOKS.some((book) => book === value);

/** Mot du Petit Office dans une adresse : `/office?livre=vierge`. L'office du jour n'en a pas. */
export const LITTLE_OFFICE_ADDRESS = 'vierge';

/** Titre du Petit Office, à la place de celui du jour. */
export const LITTLE_OFFICE_TITLE = 'Petit Office de la Sainte Vierge';
