/**
 * Mots du chapelet : ce que la page montre et ce que le lecteur d'écran dit, à chaque pas. Pur.
 *
 * Les noms des mystères attendent une édition (ADR 0012, point 3) : d'ici là, l'app dit la série et la dizaine.
 */
import { getPrayer } from '../../devotions/prayer-catalogue.ts';
import {
  AVES_IN_DECADE,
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

/** Ce qui manque, dit une fois là où on le cherche. */
export const MYSTERIES_NOTE = 'Les noms des mystères et leurs jours attendent une source relue.';

/** En toutes lettres : la police des titres n'a pas l'exposant de « 3ᵉ ». */
const DECADE_NAMES: Readonly<Record<Decade, string>> = {
  1: 'Première dizaine',
  2: 'Deuxième dizaine',
  3: 'Troisième dizaine',
  4: 'Quatrième dizaine',
  5: 'Cinquième dizaine',
};

export type RosaryStepWords = {
  /** Lignes du titre : la série puis la dizaine, ou le nom de la prière avant et après les dizaines. */
  readonly title: readonly string[];
  /** Nom de la prière, sous le texte ; `null` s'il est déjà le titre. */
  readonly prayer: string | null;
  /** « 4 sur 10 », à côté du nom ; `null` hors des *Ave*. */
  readonly count: { readonly rank: number; readonly of: number } | null;
  /** Seule phrase du lecteur d'écran à ce pas. Courte : elle revient soixante fois. */
  readonly spoken: string;
};

const lowerFirst = (words: string): string => words.charAt(0).toLowerCase() + words.slice(1);

/** Mots d'un pas. La série se redit au début de chaque dizaine, là où un livre nomme le mystère. */
export function describeRosaryStep(step: RosaryStep, series: MysterySeries): RosaryStepWords {
  const name = getPrayer(step.prayer).title;
  if (step.kind === 'frame') return { title: [name], prayer: null, count: null, spoken: name };
  const decade = DECADE_NAMES[step.decade];
  const place = lowerFirst(decade);
  const words = { title: [SERIES_NAMES[series], decade], prayer: name };
  if (step.ave !== null) {
    const count = { rank: step.ave, of: AVES_IN_DECADE };
    return { ...words, count, spoken: `${name}, ${count.rank} sur ${count.of}, ${place}` };
  }
  const spoken = step.prayer === 'pater' ? `${name}. ${SERIES_NAMES[series]}, ${place}` : `${name}, ${place}`;
  return { ...words, count: null, spoken };
}
