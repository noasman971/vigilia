/**
 * Mots du chapelet : ce que la page montre et ce que le lecteur d'écran dit, à chaque pas. Pur.
 *
 * Les noms des mystères sont ceux de la maquette acceptée le 26 décembre 2026 (ADR 0012, point 3).
 */
import { getPrayer } from '../../devotions/prayer-catalogue.ts';
import {
  AVES_IN_DECADE,
  MYSTERY_SERIES,
  type Decade,
  type MysterySeries,
  type RosaryStep,
} from '../../devotions/rosary-steps.ts';

/** Noms des trois séries. À valider par le propriétaire. */
export const SERIES_NAMES: Readonly<Record<MysterySeries, string>> = {
  joyful: 'Mystères joyeux',
  sorrowful: 'Mystères douloureux',
  glorious: 'Mystères glorieux',
};

/** Les mêmes, à côté du mot « Mystères ». */
export const SERIES_LABELS: Readonly<Record<MysterySeries, string>> = {
  joyful: 'Joyeux',
  sorrowful: 'Douloureux',
  glorious: 'Glorieux',
};

/** Choix de la série, dans l'ordre du Rosaire. */
export const SERIES_CHOICES = MYSTERY_SERIES.map((value) => ({ value, label: SERIES_LABELS[value] }));

const DECADE_NAMES: Readonly<Record<Decade, string>> = {
  1: 'première dizaine',
  2: 'deuxième dizaine',
  3: 'troisième dizaine',
  4: 'quatrième dizaine',
  5: 'cinquième dizaine',
};

/** En toutes lettres : la police des titres n'a pas l'exposant de « 3ᵉ ». */
const MYSTERY_RANKS: Readonly<Record<Decade, string>> = {
  1: 'Premier mystère',
  2: 'Deuxième mystère',
  3: 'Troisième mystère',
  4: 'Quatrième mystère',
  5: 'Cinquième mystère',
};

const lowerFirst = (words: string): string => words.charAt(0).toLowerCase() + words.slice(1);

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
};

/** Nom d'un mystère : « La Visitation ». */
export const nameMystery = (series: MysterySeries, decade: Decade): string => MYSTERY_NAMES[series][decade];

/** Son rang, avec sa série : « Deuxième mystère joyeux ». */
export const describeMystery = (series: MysterySeries, decade: Decade): string =>
  `${MYSTERY_RANKS[decade]} ${lowerFirst(SERIES_LABELS[series])}`;

export type RosaryStepWords = {
  /** Nom de la prière. */
  readonly prayer: string;
  /** « 3ᵉ mystère joyeux », sous le nom ; `null` avant et après les dizaines. */
  readonly mystery: string | null;
  /** « 4 sur 10 », au centre du chapelet ; `null` hors des *Ave*. */
  readonly count: { readonly rank: number; readonly of: number } | null;
  /** Seule phrase du lecteur d'écran à ce pas. Courte : elle revient soixante fois. */
  readonly spoken: string;
};

/** Mots d'un pas. La série se redit au début de chaque dizaine, là où un livre nomme le mystère. */
export function describeRosaryStep(step: RosaryStep, series: MysterySeries): RosaryStepWords {
  const prayer = getPrayer(step.prayer).title;
  if (step.kind === 'frame') return { prayer, mystery: null, count: null, spoken: prayer };
  const place = DECADE_NAMES[step.decade];
  // « 1er » : `AppText` en fait un exposant.
  const rank = step.decade === 1 ? '1er' : `${step.decade}ᵉ`;
  const words = { prayer, mystery: `${rank} mystère ${lowerFirst(SERIES_LABELS[series])}` };
  if (step.ave !== null) {
    const count = { rank: step.ave, of: AVES_IN_DECADE };
    return { ...words, count, spoken: `${prayer}, ${count.rank} sur ${count.of}, ${place}` };
  }
  const spoken =
    step.prayer === 'pater' ? `${prayer}. ${SERIES_NAMES[series]}, ${place}` : `${prayer}, ${place}`;
  return { ...words, count: null, spoken };
}
