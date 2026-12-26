/** Gravure et couleur d'une prière : les siennes, sinon celles de son groupe. Pur. */
import type { Prayer, PrayerGroup, PrayerId } from '../../devotions/prayer-catalogue.ts';
import type { GravureName } from '../../gravures/gravure-names.ts';
import type { SectionInk } from '../../theme/day-palette.ts';

/** Ce que montre le haut d'une page de prière. */
export type PrayerPicture = { readonly gravure: GravureName; readonly section: SectionInk };

const GROUP_PICTURES: Readonly<Record<PrayerGroup, PrayerPicture>> = {
  daily: { gravure: 'jour', section: 'gold' },
  morning: { gravure: 'matinee', section: 'gold' },
  evening: { gravure: 'soir', section: 'azure' },
  virgin: { gravure: 'vierge', section: 'azure' },
  holySpirit: { gravure: 'f-pentecote', section: 'red' },
  blessedSacrament: { gravure: 'f-dieu', section: 'gold' },
  saints: { gravure: 'f-toussaint', section: 'rose' },
  dead: { gravure: 'defunts', section: 'black' },
  mass: { gravure: 'calice', section: 'gold' },
  office: { gravure: 'choeur', section: 'green' },
};

/** Prières dont une gravure dit le sujet mieux que celle du groupe. */
const PRAYER_GRAVURES: Partial<Readonly<Record<PrayerId, GravureName>>> = {
  ave: 'f-annonciation',
  'gloria-patri': 'trinite',
  credo: 'apotres',
  confiteor: 'beichte',
  'te-deum': 'f-toussaint',
  'te-decet': 'trinite',
  'te-lucis': 'nuit',
  'salva-nos': 'nuit',
  'salve-regina': 'm-couronnement',
  'regina-caeli': 'f-paques',
  'alma-advent': 'f-annonciation',
  'alma-christmas': 'f-noel',
  'ave-regina': 'f-assomption',
  'stabat-mater': 'pieta',
  'o-sacrum-convivium': 'cene',
  'sancte-michael': 'f-michel',
  'angeli-custodes': 'ange',
  'te-joseph': 'f-joseph',
  transfige: 'f-coeur',
  'vidi-aquam': 'f-paques',
};

/** Gravure d'une prière, à l'encre de son groupe. */
export function findPrayerPicture({ id, group }: Pick<Prayer, 'id' | 'group'>): PrayerPicture {
  const picture = GROUP_PICTURES[group];
  return { ...picture, gravure: PRAYER_GRAVURES[id] ?? picture.gravure };
}
