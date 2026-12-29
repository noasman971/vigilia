/**
 * Formes du chapelet : ce qui se dit, dans quel ordre, et sur quel grain. Pur ; aucun texte n'est ici, seulement des clés.
 *
 * `simple` et `full` suivent l'ordre des documents du propriétaire (« simplifié », « complet »), `mercy` celui de la
 * Miséricorde. `latin` n'a que les prières que la base de contenu a en latin. Un pas n'a qu'une prière : l'écran n'en
 * montre jamais deux à la fois. Celles qui se suivent sur un même grain sont autant de pas.
 */
import type { RosaryPrayerKey } from '../library/library-types.ts';

/** Prière d'un pas. `grace` : la grâce du mystère de la dizaine. */
export type RosaryPrayer = RosaryPrayerKey | 'grace';

/** « 2 sur 3 ». */
export type BeadCount = { readonly rank: number; readonly of: number };

/** Pas d'avant les dizaines. */
export type OpeningStep = {
  readonly prayer: RosaryPrayer;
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
  /** Prières qui ferment une dizaine, sans grain à elles. */
  readonly decadeEnd: readonly RosaryPrayer[];
  readonly closing: readonly RosaryPrayer[];
};

/** Clé d'une forme ; elle est aussi dans la place gardée. */
export type RosaryFormId = 'simple' | 'full' | 'mercy' | 'latin';

/** Clés des chapelets : le Rosaire, le seul qui ait des mystères, et la Miséricorde. */
export const MARIAN = 'rosaire';
export const MERCY = 'misericorde';

const SMALL_BEADS = [2, 3, 4] as const;

/** *Pater* et trois *Ave* du pendant, *Gloria* : le début commun de `simple` et de `latin`, après la croix. */
const PENDANT_STEPS: readonly OpeningStep[] = [
  { prayer: 'pater', bead: 1 },
  ...SMALL_BEADS.map((bead, index) => ({
    prayer: 'ave' as const,
    bead,
    count: { rank: index + 1, of: 3 },
  })),
  { prayer: 'gloria-patri', bead: 4 },
];

/** La croix, puis le *Credo* : le début de `simple` et de `latin`. */
const SHORT_OPENING: readonly OpeningStep[] = [
  { prayer: 'sign-of-the-cross', bead: 0 },
  { prayer: 'credo', bead: 0 },
  ...PENDANT_STEPS,
];

const MARIAN_DECADE = { hasMysteries: true, largeBead: 'pater', smallBead: 'ave' } as const;

/** Toutes les formes. */
export const ROSARY_FORMS: Readonly<Record<RosaryFormId, RosaryForm>> = {
  simple: {
    ...MARIAN_DECADE,
    opening: SHORT_OPENING,
    decadeEnd: ['gloria-patri', 'o-my-jesus', 'o-mary-conceived'],
    closing: [],
  },
  full: {
    ...MARIAN_DECADE,
    opening: [
      { prayer: 'sign-of-the-cross', bead: 0 },
      { prayer: 'holy-spirit', bead: 0 },
      { prayer: 'contrition', bead: 0 },
      { prayer: 'offering', bead: 0 },
      { prayer: 'nicene-creed', bead: 0 },
      { prayer: 'pater', bead: 1 },
      // Chacun des trois *Ave* a son intention, sur le même grain.
      { prayer: 'first-small-bead', bead: 2, count: { rank: 1, of: 3 } },
      { prayer: 'ave', bead: 2, count: { rank: 1, of: 3 } },
      { prayer: 'second-small-bead', bead: 3, count: { rank: 2, of: 3 } },
      { prayer: 'ave', bead: 3, count: { rank: 2, of: 3 } },
      { prayer: 'third-small-bead', bead: 4, count: { rank: 3, of: 3 } },
      { prayer: 'ave', bead: 4, count: { rank: 3, of: 3 } },
      { prayer: 'gloria-patri', bead: 4 },
    ],
    decadeEnd: ['grace', 'gloria-patri', 'o-my-jesus', 'jesus-mary', 'o-mary-conceived'],
    closing: ['final-prayer', 'final-versicles', 'litany', 'we-fly-to-you'],
  },
  mercy: {
    opening: [
      { prayer: 'sign-of-the-cross', bead: 0 },
      { prayer: 'mercy-opening', bead: 1 },
      { prayer: 'blood-and-water', bead: 1 },
      { prayer: 'pater', bead: 2 },
      { prayer: 'ave', bead: 3 },
      { prayer: 'credo', bead: 4 },
    ],
    hasMysteries: false,
    largeBead: 'eternal-father',
    smallBead: 'sorrowful-passion',
    decadeEnd: [],
    closing: [],
  },
  // Rien après la cinquième dizaine : ce qui s'y dit attend le propriétaire (docs/devotions.md).
  latin: { ...MARIAN_DECADE, opening: SHORT_OPENING, decadeEnd: ['gloria-patri'], closing: [] },
};
