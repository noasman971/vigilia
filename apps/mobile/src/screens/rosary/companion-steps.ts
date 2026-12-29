/** Où l'on en est d'un chapelet, et ce que le lecteur d'écran en dit. Pur. */
import type {
  BeadChain,
  CompanionRosary,
  Rosaries,
  RosaryBeadStep,
  RosarySeries,
} from '../../companion/texts.ts';
import type { PrayerId } from '../../devotions/prayer-catalogue.ts';
import type { RosaryPlace } from '../../devotions/rosary-place.ts';
import type { MysterySeries } from '../../devotions/rosary-steps.ts';
import { findAskedRosary, type RosaryRequest } from './rosary-request.ts';

export type CompanionPlace = {
  readonly rosary: CompanionRosary;
  readonly series: RosarySeries;
  readonly step: number;
};

export const readChain = ({ rosary, series }: Omit<CompanionPlace, 'step'>): BeadChain =>
  rosary.series[series] ?? rosary.series.joyful;

/** Ce que l'écran sait en ouvrant un chapelet. */
export type RosaryOpening = {
  readonly seriesOfDay: MysterySeries;
  /** Réglage « Mystères lumineux ». Faux : une adresse ou une place gardée qui les demande ne les ouvre pas. */
  readonly showsLuminous: boolean;
  /** Place quittée il y a peu ; `null` : aucune, ou le réglage n'en veut pas. */
  readonly left: RosaryPlace | null;
};

/**
 * Chapelet que l'adresse demande, à la place où on l'a laissé, ou au mystère demandé.
 * @returns `null` si la bibliothèque n'a pas ce chapelet.
 */
export function openCompanionRosary(
  { rosaries }: Rosaries,
  request: RosaryRequest,
  { seriesOfDay, showsLuminous, left }: RosaryOpening,
): CompanionPlace | null {
  const isHidden = (series: MysterySeries | null) => series === 'luminous' && !showsLuminous;
  const { series: asked, decade } = isHidden(request.series) ? { series: null, decade: null } : request;
  const id = findAskedRosary(request);
  const rosary = rosaries.find((known) => known.id === id);
  if (rosary === undefined) return null;
  const wanted = asked ?? seriesOfDay;
  const series = rosary.series[wanted] === undefined ? 'joyful' : wanted;
  if (decade !== null) {
    const step = readChain({ rosary, series }).steps.findIndex(({ mystery }) => mystery === decade - 1);
    return { rosary, series, step: Math.max(0, step) };
  }
  if (left !== null && left.rosary === id && !isHidden(left.series)) {
    if (asked === null || left.series === series) {
      const step = findLeftStep(readChain({ rosary, series: left.series }), left);
      return { rosary, series: left.series, step };
    }
  }
  return { rosary, series, step: 0 };
}

/**
 * Pas d'une place gardée. Si le chapelet n'a plus autant de pas (une autre forme, ou des textes arrivés depuis), le rang ne
 * vaut plus rien : le premier pas du même grain. À défaut, la croix.
 */
function findLeftStep({ steps }: BeadChain, { step, bead, stepCount }: RosaryPlace): number {
  if (stepCount === undefined || stepCount === steps.length) return step < steps.length ? step : 0;
  const found = steps.findIndex((candidate) => candidate.bead === bead);
  return Math.max(0, found);
}

/** Mystère de la dizaine où est un pas, de 0 à 4 ; `null` : le pas est au début, ou à la fin. */
export function findDecadeMystery(steps: readonly RosaryBeadStep[], step: number): number | null {
  const page = steps.slice(0, step + 1).findLast(({ mystery }) => mystery !== null);
  // « 1ᵉʳ mystère », puis « 1ᵉʳ mystère : L'Annonciation » à chaque grain de sa dizaine.
  return page !== undefined && steps[step]?.place.startsWith(page.place) === true ? page.mystery : null;
}

/** Grains allumés jusqu'à un pas, dans l'ordre. */
export const listLitBeads = (steps: readonly RosaryBeadStep[], step: number): readonly number[] =>
  steps.slice(0, step + 1).map(({ bead }) => bead);

/** « Fruit : l'humilité » ; vide sans fruit connu. */
export const writeFruit = (fruit: string): string => (fruit === '' ? '' : `Fruit : ${fruit}`);

/**
 * « Je vous salue, Marie, 3 sur 10, 1ᵉʳ mystère : L'Annonciation ».
 * @param fruit Fruit du mystère, à sa page.
 */
export function speakBeadStep({ title, count, place }: RosaryBeadStep, fruit = ''): string {
  const words = [title, count === null ? '' : `${count.rank} sur ${count.of}`, place, writeFruit(fruit)];
  return words.filter((word) => word !== '').join(', ');
}

/**
 * Coup senti quand un pas commence. Deux coups : un mystère, un *Pater*, un gros grain. Un coup long : la dizaine est dite,
 * c'est la première prière d'après son dernier grain, ou le *Gloria*. Un coup bref : tout le reste.
 */
export function selectBeadVibration({ beads, steps }: BeadChain, rank: number): PrayerId {
  const [before, step] = [steps[rank - 1], steps[rank]];
  if (step === undefined) return 'ave';
  const { prayers, bead, count, mystery } = step;
  if (prayers.includes('gloria')) return 'gloria-patri';
  const staysOnBead = before?.mystery === null && before.bead === bead;
  if (mystery !== null || prayers.includes('pater') || (beads[bead] === 'g' && !staysOnBead)) return 'pater';
  const endsDecade = staysOnBead && count === null && before.count !== null;
  return endsDecade && before.count?.rank === before.count?.of ? 'gloria-patri' : 'ave';
}
