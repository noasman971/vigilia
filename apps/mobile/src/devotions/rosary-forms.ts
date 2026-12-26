/**
 * Formes du chapelet : ce qui se dit, dans quel ordre, et sur quel grain. Pur ; aucun texte n'est ici, seulement des clés.
 *
 * `simple` et `full` suivent l'ordre des documents du propriétaire (« simplifié », « complet »), `mercy` celui de la
 * Miséricorde. `latin` sert quand la bibliothèque manque : les prières que la base de contenu a en latin.
 */
import type { RosaryPrayerKey } from '../library/library-types.ts';

/** Prière d'un pas. `grace` : la grâce du mystère de la dizaine, propre à chaque mystère. */
export type RosaryPrayer = RosaryPrayerKey | 'grace';

/** Prières d'un même pas, dans l'ordre où elles se disent. */
export type SaidPrayers = readonly [RosaryPrayer, ...RosaryPrayer[]];

/** « 2 sur 3 ». */
export type BeadCount = { readonly rank: number; readonly of: number };

/** Pas d'avant les dizaines. */
export type OpeningStep = {
  readonly prayers: SaidPrayers;
  /** Grain allumé : 0 est la croix, puis 1 à 4 en remontant vers la médaille. */
  readonly bead: 0 | 1 | 2 | 3 | 4;
  readonly count?: BeadCount;
};

/** Forme du chapelet : autour des cinq dizaines et dans chacune. */
export type RosaryForm = {
  readonly opening: readonly OpeningStep[];
  /** Vrai : la page du mystère vient avant chaque dizaine. */
  readonly hasMysteries: boolean;
  /** Prière du gros grain, puis de chacun des dix petits. */
  readonly largeBead: RosaryPrayer;
  readonly smallBead: RosaryPrayer;
  /** Pas qui ferment une dizaine, sans grain à eux. */
  readonly decadeEnd: readonly SaidPrayers[];
  readonly closing: readonly SaidPrayers[];
};

/** Clé d'une forme ; elle est aussi dans la place gardée. */
export type RosaryFormId = 'simple' | 'full' | 'mercy' | 'latin';

const SMALL_BEADS = [2, 3, 4] as const;

/** Croix, *Pater* et trois *Ave* du pendant, *Gloria* : le début commun de `simple` et de `latin`. */
const SHORT_OPENING: readonly OpeningStep[] = [
  { prayers: ['sign-of-the-cross'], bead: 0 },
  { prayers: ['credo'], bead: 0 },
  { prayers: ['pater'], bead: 1 },
  ...SMALL_BEADS.map((bead, index) => ({
    prayers: ['ave'] as const,
    bead,
    count: { rank: index + 1, of: 3 },
  })),
  { prayers: ['gloria-patri'], bead: 4 },
];

const MARIAN_DECADE = { hasMysteries: true, largeBead: 'pater', smallBead: 'ave' } as const;

/** Toutes les formes. */
export const ROSARY_FORMS: Readonly<Record<RosaryFormId, RosaryForm>> = {
  simple: {
    ...MARIAN_DECADE,
    opening: SHORT_OPENING,
    decadeEnd: [['gloria-patri', 'o-my-jesus', 'o-mary-conceived']],
    closing: [],
  },
  full: {
    ...MARIAN_DECADE,
    opening: [
      { prayers: ['sign-of-the-cross'], bead: 0 },
      { prayers: ['holy-spirit'], bead: 0 },
      { prayers: ['contrition'], bead: 0 },
      { prayers: ['offering'], bead: 0 },
      { prayers: ['nicene-creed'], bead: 0 },
      { prayers: ['pater'], bead: 1 },
      { prayers: ['first-small-bead', 'ave'], bead: 2, count: { rank: 1, of: 3 } },
      { prayers: ['second-small-bead', 'ave'], bead: 3, count: { rank: 2, of: 3 } },
      { prayers: ['third-small-bead', 'ave'], bead: 4, count: { rank: 3, of: 3 } },
      { prayers: ['gloria-patri'], bead: 4 },
    ],
    decadeEnd: [['grace'], ['gloria-patri', 'o-my-jesus', 'jesus-mary', 'o-mary-conceived']],
    closing: [['final-prayer'], ['final-versicles'], ['litany'], ['we-fly-to-you']],
  },
  mercy: {
    opening: [
      { prayers: ['sign-of-the-cross'], bead: 0 },
      { prayers: ['mercy-opening', 'blood-and-water'], bead: 1 },
      { prayers: ['pater'], bead: 2 },
      { prayers: ['ave'], bead: 3 },
      { prayers: ['credo'], bead: 4 },
    ],
    hasMysteries: false,
    largeBead: 'eternal-father',
    smallBead: 'sorrowful-passion',
    decadeEnd: [],
    closing: [],
  },
  latin: { ...MARIAN_DECADE, opening: SHORT_OPENING, decadeEnd: [['gloria-patri']], closing: [] },
};

/** Prières que la base de contenu a en latin ; les autres n'existent qu'en français. */
const LATIN_PRAYERS = ['sign-of-the-cross', 'credo', 'pater', 'ave', 'gloria-patri'] as const;

export type LatinRosaryPrayer = (typeof LATIN_PRAYERS)[number];

export const hasLatinText = (prayer: RosaryPrayer): prayer is LatinRosaryPrayer =>
  LATIN_PRAYERS.some((known) => known === prayer);
