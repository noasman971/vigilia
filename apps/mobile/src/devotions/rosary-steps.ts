/**
 * Pas du chapelet : une suite déduite d'une forme (`rosary-forms.ts`). Aucun écran ne compte les grains lui-même : titre,
 * phrase dite, grain allumé et vibration viennent du pas (ADR 0012, section 4.2). Pur.
 */
import {
  ROSARY_FORMS,
  type BeadCount,
  type RosaryForm,
  type RosaryFormId,
  type RosaryPrayer,
} from './rosary-forms.ts';

/** Séries de mystères, dans l'ordre des choix. La dernière n'est là que si le réglage le veut (`rosary-days.ts`). */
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

/** Une prière à dire, et une seule. */
export type PrayerStep = {
  readonly kind: 'prayer';
  readonly moment: 'opening' | 'decade' | 'closing';
  /** `null` avant et après les dizaines. */
  readonly decade: Decade | null;
  readonly prayer: RosaryPrayer;
  /** Rang du grain dans sa suite ; `null` : rien à compter. */
  readonly count: BeadCount | null;
  /** Rang du grain allumé. Une prière sans grain à elle garde celui d'avant. */
  readonly bead: number;
};

/** Pas du chapelet. */
export type RosaryStep = MysteryStep | PrayerStep;

function listDecadeSteps(form: RosaryForm, decade: Decade): RosaryStep[] {
  const largeBead = FIRST_DECADE_BEAD + (decade - 1) * BEADS_IN_DECADE;
  const pray = (prayer: RosaryPrayer, bead: number, count: BeadCount | null = null): PrayerStep => ({
    ...{ kind: 'prayer', moment: 'decade', decade, prayer, count, bead },
  });
  return [
    ...(form.hasMysteries ? [{ kind: 'mystery', decade } as const] : []),
    pray(form.largeBead, largeBead),
    ...Array.from({ length: AVES_IN_DECADE }, (_, index) =>
      pray(form.smallBead, largeBead + index + 1, { rank: index + 1, of: AVES_IN_DECADE }),
    ),
    ...form.decadeEnd.map((prayer) => pray(prayer, largeBead + AVES_IN_DECADE)),
  ];
}

/** Tous les pas d'une forme, dans l'ordre. */
export function listRosarySteps(form: RosaryForm): RosaryStep[] {
  const opening = form.opening.map(({ prayer, bead, count = null }): PrayerStep => ({
    ...{ kind: 'prayer', moment: 'opening', decade: null, prayer, count, bead },
  }));
  const closing = form.closing.map((prayer): PrayerStep => ({
    ...{ kind: 'prayer', moment: 'closing', decade: null, prayer, count: null, bead: MEDAL_BEAD },
  }));
  return [...opening, ...DECADES.flatMap((decade) => listDecadeSteps(form, decade)), ...closing];
}

const FORM_IDS = Object.keys(ROSARY_FORMS) as readonly RosaryFormId[];

/** Pas de chaque forme. */
export const ROSARY_STEPS = Object.fromEntries(
  FORM_IDS.map((id) => [id, listRosarySteps(ROSARY_FORMS[id])]),
) as unknown as Readonly<Record<RosaryFormId, readonly RosaryStep[]>>;
