/**
 * Mots du chapelet : les séries et les mystères. Pur.
 *
 * Les noms des mystères sont ceux de la maquette acceptée le 26 décembre 2026 (ADR 0012, point 3) ; les cinq lumineux
 * suivent le même style.
 */
import { MYSTERY_SERIES, type Decade, type MysterySeries } from '../../devotions/rosary-steps.ts';

/** Noms des quatre séries. À valider par le propriétaire. */
export const SERIES_NAMES: Readonly<Record<MysterySeries, string>> = {
  joyful: 'Mystères joyeux',
  sorrowful: 'Mystères douloureux',
  glorious: 'Mystères glorieux',
  luminous: 'Mystères lumineux',
};

/** Les mêmes, à côté du mot « Mystères ». */
export const SERIES_LABELS: Readonly<Record<MysterySeries, string>> = {
  joyful: 'Joyeux',
  sorrowful: 'Douloureux',
  glorious: 'Glorieux',
  luminous: 'Lumineux',
};

/**
 * Séries à choisir, dans l'ordre de `MYSTERY_SERIES`.
 * @param showsLuminous Réglage « Mystères lumineux » : faux, les trois séries de 1962, et rien ne dit qu'il y en a une autre.
 */
export const listSeriesChoices = (showsLuminous: boolean) =>
  MYSTERY_SERIES.filter((series) => showsLuminous || series !== 'luminous').map((value) => ({
    ...{ value, label: SERIES_LABELS[value] },
  }));

/** Dizaines d'un chapelet sans mystères. */
export const DECADE_NAMES: Readonly<Record<Decade, string>> = {
  1: 'Première dizaine',
  2: 'Deuxième dizaine',
  3: 'Troisième dizaine',
  4: 'Quatrième dizaine',
  5: 'Cinquième dizaine',
};

/** Nom de l'autre chapelet. */
export const MERCY_NAME = 'Chapelet de la Miséricorde';

const MYSTERY_NAMES: Readonly<Record<MysterySeries, Readonly<Record<Decade, string>>>> = {
  joyful: {
    1: 'L’Annonciation',
    2: 'La Visitation',
    3: 'La Nativité',
    4: 'La Présentation au Temple',
    5: 'Le Recouvrement de Jésus au Temple',
  },
  sorrowful: {
    1: 'L’Agonie au jardin des Oliviers',
    2: 'La Flagellation',
    3: 'Le Couronnement d’épines',
    4: 'Le Portement de la Croix',
    5: 'Le Crucifiement et la mort de Jésus',
  },
  glorious: {
    1: 'La Résurrection',
    2: 'L’Ascension',
    3: 'La Pentecôte',
    4: 'L’Assomption de la Vierge Marie',
    5: 'Le Couronnement de la Vierge Marie',
  },
  luminous: {
    1: 'Le Baptême de Jésus',
    2: 'Les Noces de Cana',
    3: 'L’Annonce du Royaume',
    4: 'La Transfiguration',
    5: 'L’Institution de l’Eucharistie',
  },
};

/** Nom d'un mystère : « La Visitation ». */
export const nameMystery = (series: MysterySeries, decade: Decade): string => MYSTERY_NAMES[series][decade];
