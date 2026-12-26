/**
 * Pas du chapelet : une suite déduite d'une forme. Aucun écran ne compte les grains lui-même : titre, phrase dite,
 * place sur le tour et vibration viennent du pas (ADR 0012, section 4.2). Pur.
 */
import type { PrayerId } from './prayer-catalogue.ts';

/** Séries de mystères, dans l'ordre du Rosaire. Les quinze mystères seulement (ADR 0012, point 4, à valider). */
export const MYSTERY_SERIES = ['joyful', 'sorrowful', 'glorious'] as const;

/** Série de mystères. */
export type MysterySeries = (typeof MYSTERY_SERIES)[number];

/** Dizaines d'un chapelet. */
export const DECADES = [1, 2, 3, 4, 5] as const;

/** Rang d'une dizaine, de 1 à 5. */
export type Decade = (typeof DECADES)[number];

/** *Ave* d'une dizaine. */
export const AVES_IN_DECADE = 10;

/** Forme du chapelet : ce qui se dit avant et après les cinq dizaines. */
export type RosaryForm = {
  readonly id: string;
  readonly opening: readonly PrayerId[];
  readonly closing: readonly PrayerId[];
};

/**
 * Cinq dizaines seules : l'état d'ici une édition qui atteste le début et la fin (ADR 0012, point 5, à valider). Une
 * autre forme est une donnée de plus, jamais un autre écran.
 */
export const DECADES_ONLY: RosaryForm = { id: 'decades-only', opening: [], closing: [] };

/** Forme que l'app propose : la même pour l'écran et pour la reprise au lancement. */
export const ROSARY_FORM = DECADES_ONLY;

/** Pas d'une dizaine. */
export type DecadeStep = {
  readonly kind: 'decade';
  readonly decade: Decade;
  readonly prayer: Extract<PrayerId, 'pater' | 'ave' | 'gloria-patri'>;
  /** Rang de l'*Ave*, de 1 à 10 ; `null` pour les deux autres prières. */
  readonly ave: number | null;
};

/** Pas d'avant ou d'après les dizaines. */
export type FrameStep = {
  readonly kind: 'frame';
  readonly moment: 'opening' | 'closing';
  readonly prayer: PrayerId;
};

/** Pas du chapelet : une prière à dire. */
export type RosaryStep = DecadeStep | FrameStep;

function listDecadeSteps(decade: Decade): DecadeStep[] {
  const aves = Array.from({ length: AVES_IN_DECADE }, (_, index) => index + 1);
  return [
    { kind: 'decade', decade, prayer: 'pater', ave: null },
    ...aves.map((ave): DecadeStep => ({ kind: 'decade', decade, prayer: 'ave', ave })),
    { kind: 'decade', decade, prayer: 'gloria-patri', ave: null },
  ];
}

/** Tous les pas d'une forme, dans l'ordre. Avec `DECADES_ONLY` : soixante. */
export function listRosarySteps(form: RosaryForm): RosaryStep[] {
  const frame = (moment: FrameStep['moment']): FrameStep[] =>
    form[moment].map((prayer) => ({ kind: 'frame', moment, prayer }));
  return [...frame('opening'), ...DECADES.flatMap(listDecadeSteps), ...frame('closing')];
}

/**
 * Rang du pas atteint. Avancer au dernier pas n'y change rien, reculer au premier non plus : seul « Terminer »
 * ferme l'écran, pour ne pas sortir sans le vouloir quand on ne regarde pas.
 * @param step Rang du pas en cours, à partir de 0.
 * @param direction `1` avance, `-1` recule.
 */
export const moveRosaryStep = (steps: readonly RosaryStep[], step: number, direction: 1 | -1): number =>
  Math.max(0, Math.min(steps.length - 1, step + direction));

/** Vrai au dernier pas : « Suivant » y devient « Terminer ». */
export const isLastRosaryStep = (steps: readonly RosaryStep[], step: number): boolean =>
  step === steps.length - 1;

/** Place dans le chapelet : un pas, ou, avant le *Pater* d'une dizaine, la page de son mystère. */
export type RosaryPosition = { readonly step: number; readonly isMystery: boolean };

const opensDecade = (step: RosaryStep | undefined): boolean =>
  step?.kind === 'decade' && step.prayer === 'pater';

/** Place où l'on arrive à un pas : devant le mystère, si ce pas ouvre une dizaine. */
export const arriveAtRosaryStep = (steps: readonly RosaryStep[], step: number): RosaryPosition => ({
  step,
  isMystery: opensDecade(steps[step]),
});

/**
 * Place suivante ou précédente. Le mystère d'une dizaine se médite avant son *Pater* ; il n'est pas un pas : la place
 * gardée ne change pas de forme.
 * @returns La même place au bout du chapelet.
 */
export function moveRosaryPosition(
  steps: readonly RosaryStep[],
  position: RosaryPosition,
  direction: 1 | -1,
): RosaryPosition {
  const { step, isMystery } = position;
  if (isMystery && direction === 1) return { step, isMystery: false };
  if (!isMystery && direction === -1 && opensDecade(steps[step])) return { step, isMystery: true };
  const reached = moveRosaryStep(steps, step, direction);
  if (reached === step) return position;
  return direction === 1 ? arriveAtRosaryStep(steps, reached) : { step: reached, isMystery: false };
}

/** Rang du premier pas d'une dizaine. */
export const findDecadeStep = (steps: readonly RosaryStep[], decade: Decade): number =>
  Math.max(
    0,
    steps.findIndex((step) => step.kind === 'decade' && step.decade === decade),
  );
