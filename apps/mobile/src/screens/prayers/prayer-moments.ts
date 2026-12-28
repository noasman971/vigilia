/** Prière du matin et prière du soir : leurs cartes, et leurs anciennes adresses. Pur. */
import type { PrayerPicture } from './prayer-gravures.ts';

/** Mot de l'adresse : `/priere/matin`. Aucune prière du catalogue n'a cette clé. */
export type MomentId = 'matin' | 'soir';

export type PrayerMoment = PrayerPicture & {
  readonly id: MomentId;
  readonly title: string;
  readonly detail: string;
};

/** Les deux moments, dans l'ordre du jour. */
export const PRAYER_MOMENTS: Readonly<Record<MomentId, PrayerMoment>> = {
  matin: {
    id: 'matin',
    title: 'Prière du matin',
    detail: 'Offrir sa journée',
    gravure: 'matinee',
    section: 'azure',
  },
  soir: {
    id: 'soir',
    title: 'Prière du soir',
    detail: 'Finir avec Dieu',
    gravure: 'soir',
    section: 'purple',
  },
};

/** Moment que nomme une adresse, ou `null`. */
export const findPrayerMoment = (id: string): PrayerMoment | null =>
  id === 'matin' || id === 'soir' ? PRAYER_MOMENTS[id] : null;
