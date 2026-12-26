/** Prière du matin et prière du soir : les prières du catalogue de ces deux groupes, à la suite. Pur. */
import { PRAYERS, type Prayer } from '../../devotions/prayer-catalogue.ts';
import type { PrayerPicture } from './prayer-gravures.ts';

/** Mot de l'adresse : `/priere/matin`. Aucune prière du catalogue n'a cette clé. */
export type MomentId = 'matin' | 'soir';

export type PrayerMoment = PrayerPicture & {
  readonly id: MomentId;
  readonly title: string;
  readonly detail: string;
  readonly prayers: readonly Prayer[];
};

const listGroup = (group: Prayer['group']) => PRAYERS.filter((prayer) => prayer.group === group);

/** Les deux moments, dans l'ordre du jour. */
export const PRAYER_MOMENTS: Readonly<Record<MomentId, PrayerMoment>> = {
  matin: {
    id: 'matin',
    title: 'Prière du matin',
    detail: 'Offrir sa journée',
    gravure: 'matinee',
    section: 'azure',
    prayers: listGroup('morning'),
  },
  soir: {
    id: 'soir',
    title: 'Prière du soir',
    detail: 'Finir avec Dieu',
    gravure: 'soir',
    section: 'purple',
    prayers: listGroup('evening'),
  },
};

/** Moment que nomme une adresse, ou `null`. */
export const findPrayerMoment = (id: string): PrayerMoment | null =>
  id === 'matin' || id === 'soir' ? PRAYER_MOMENTS[id] : null;
