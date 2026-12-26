/** Gravure de chaque mystère, et couleur de sa série (maquette du 26 décembre 2026). Pur. */
import type { Decade, MysterySeries } from '../../devotions/rosary-steps.ts';
import type { GravureName } from '../../gravures/gravure-names.ts';
import type { SectionInk } from '../../theme/day-palette.ts';

const PICTURES: Readonly<Record<MysterySeries, Readonly<Record<Decade, GravureName>>>> = {
  joyful: {
    1: 'm-annonciation',
    2: 'm-visitation',
    3: 'm-nativite',
    4: 'm-presentation',
    5: 'm-recouvrement',
  },
  sorrowful: {
    1: 'm-agonie',
    2: 'm-flagellation',
    3: 'm-epines',
    4: 'm-portement',
    5: 'm-crucifiement',
  },
  glorious: {
    1: 'm-resurrection',
    2: 'm-ascension',
    3: 'm-pentecote',
    4: 'm-assomption',
    5: 'm-couronnement',
  },
  luminous: {
    1: 'bapteme',
    2: 'm-cana',
    3: 'm-royaume',
    4: 'transfiguration',
    5: 'cene',
  },
};

/** Gravure d'un mystère. */
export const selectMysteryPicture = (series: MysterySeries, decade: Decade): GravureName =>
  PICTURES[series][decade];

/** Encre des gravures d'une série. */
export const SERIES_INKS: Readonly<Record<MysterySeries, SectionInk>> = {
  joyful: 'gold',
  sorrowful: 'purple',
  glorious: 'azure',
  luminous: 'green',
};
