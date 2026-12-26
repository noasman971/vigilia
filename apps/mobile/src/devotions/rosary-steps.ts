/**
 * Pas du chapelet : une suite déduite d'une forme (`rosary-forms.ts`). Aucun écran ne compte les grains lui-même : titre,
 * phrase dite, grain allumé et vibration viennent du pas (ADR 0012, section 4.2). Pur.
 */
import {
  ROSARY_FORMS,
  type BeadCount,
  type RosaryForm,
  type RosaryFormId,
  type SaidPrayers,
} from './rosary-forms.ts';

/** Séries de mystères, dans l'ordre des choix. Celle du jour reste l'une des trois premières (`rosary-days.ts`). */
export const MYSTERY_SERIES = ['joyful', 'sorrowful', 'glorious', 'luminous'] as const;

/** Série de mystères. */
export type MysterySeries = (typeof MYSTERY_SERIES)[number];

/** Dizaines d'un chapelet. */
export const DECADES = [1, 2, 3, 4, 5] as const;

/** Rang d'une dizaine, de 1 à 5. */
export type Decade = (typeof DECADES)[number];

/** Petits grains d'une dizaine. */
export const AVES_IN_DECADE = 10;
/** Un gros grain, puis dix petits. */
export const BEADS_IN_DECADE = AVES_IN_DECADE + 1;

/**
 * Rang d'un grain dans l'ordre où le chapelet se prie : 0 la croix, 1 à 5 le pendant, 6 à 59 le tour, 60 la médaille. Le
 * gros grain de la première dizaine est le dernier du pendant.
 */
export const CROSS_BEAD = 0;
export const FIRST_DECADE_BEAD = 5;
export const MEDAL_BEAD = FIRST_DECADE_BEAD + DECADES.length * BEADS_IN_DECADE;

/** Page d'un mystère, avant les grains de sa dizaine. */
export type MysteryStep = { readonly kind: 'mystery'; readonly decade: Decade };

/** Prière à dire, ou plusieurs qui se suivent. */
export type PrayerStep = {
  readonly kind: 'prayer';
  readonly moment: 'opening' | 'decade' | 'closing';
  /** `null` avant et après les dizaines. */
  readonly decade: Decade | null;
  readonly prayers: SaidPrayers;
  /** Rang du grain dans sa suite ; `null` : rien à compter. */
  readonly count: BeadCount | null;
  /** Rang du grain allumé. Une prière sans grain à elle garde celui d'avant. */
  readonly bead: number;
};

/** Pas du chapelet. */
export type RosaryStep = MysteryStep | PrayerStep;

function listDecadeSteps(form: RosaryForm, decade: Decade): RosaryStep[] {
  const largeBead = FIRST_DECADE_BEAD + (decade - 1) * BEADS_IN_DECADE;
  const pray = (prayers: SaidPrayers, bead: number, count: BeadCount | null = null): PrayerStep => ({
    ...{ kind: 'prayer', moment: 'decade', decade, prayers, count, bead },
  });
  return [
    ...(form.hasMysteries ? [{ kind: 'mystery', decade } as const] : []),
    pray([form.largeBead], largeBead),
    ...Array.from({ length: AVES_IN_DECADE }, (_, index) =>
      pray([form.smallBead], largeBead + index + 1, { rank: index + 1, of: AVES_IN_DECADE }),
    ),
    ...form.decadeEnd.map((prayers) => pray(prayers, largeBead + AVES_IN_DECADE)),
  ];
}

/** Tous les pas d'une forme, dans l'ordre. */
export function listRosarySteps(form: RosaryForm): RosaryStep[] {
  const opening = form.opening.map(({ prayers, bead, count = null }): PrayerStep => ({
    ...{ kind: 'prayer', moment: 'opening', decade: null, prayers, count, bead },
  }));
  const closing = form.closing.map((prayers): PrayerStep => ({
    ...{ kind: 'prayer', moment: 'closing', decade: null, prayers, count: null, bead: MEDAL_BEAD },
  }));
  return [...opening, ...DECADES.flatMap((decade) => listDecadeSteps(form, decade)), ...closing];
}

const FORM_IDS = Object.keys(ROSARY_FORMS) as readonly RosaryFormId[];

/** Pas de chaque forme. */
export const ROSARY_STEPS = Object.fromEntries(
  FORM_IDS.map((id) => [id, listRosarySteps(ROSARY_FORMS[id])]),
) as unknown as Readonly<Record<RosaryFormId, readonly RosaryStep[]>>;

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

/** Rang du premier pas d'une dizaine : la page de son mystère, ou son gros grain. */
export const findDecadeStep = (steps: readonly RosaryStep[], decade: Decade): number =>
  Math.max(
    0,
    steps.findIndex((step) => step.decade === decade),
  );

/** Un grain compté se reconnaît à son rang : au pendant, le troisième *Ave* a une prière avant lui dans `full`. */
const isSameStep = (one: RosaryStep, other: RosaryStep): boolean =>
  one.decade === other.decade &&
  (one.kind === 'mystery' || other.kind === 'mystery'
    ? one.kind === other.kind
    : one.moment === other.moment &&
      one.count?.rank === other.count?.rank &&
      (one.count !== null || one.prayers[0] === other.prayers[0]));

const isOnSameBead = (one: RosaryStep, other: RosaryStep): boolean =>
  one.kind === 'prayer' && other.kind === 'prayer' && one.moment === other.moment && one.bead === other.bead;

/**
 * Même place dans une autre forme, quand on en change en priant : le même grain compté ou la même prière, sinon la
 * dernière dite sur le même grain. Une fin que l'autre forme n'a pas mène à son dernier pas.
 */
export function findSamePlace(from: readonly RosaryStep[], to: readonly RosaryStep[], step: number): number {
  const current = from[step];
  if (current === undefined) return 0;
  const same = to.findIndex((candidate) => isSameStep(candidate, current));
  if (same >= 0) return same;
  const near = to.findLastIndex((candidate) => isOnSameBead(candidate, current));
  if (near >= 0) return near;
  return current.kind === 'prayer' && current.moment === 'closing' ? to.length - 1 : 0;
}
