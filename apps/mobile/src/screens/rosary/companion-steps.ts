/** Où l'on en est d'un chapelet de la bibliothèque, et ce que le lecteur d'écran en dit. Pur, sauf la place gardée. */
import type { PrayerId } from '../../devotions/prayer-catalogue.ts';
import type { MysterySeries } from '../../devotions/rosary-steps.ts';
import type {
  BeadChain,
  CompanionRosary,
  Rosaries,
  RosaryBeadStep,
  RosarySeries,
} from '../../companion/texts.ts';
import type { RosaryRequest } from './rosary-request.ts';

/** Le chapelet marial : le seul qui ait des mystères. */
export const MARIAN = 'rosaire';
/** Séries de la maquette : celles que disait un missel de 1962. */
export const COMPANION_SERIES = [
  'joyful',
  'sorrowful',
  'glorious',
] as const satisfies readonly MysterySeries[];

const isKnownSeries = (series: MysterySeries): series is RosarySeries =>
  COMPANION_SERIES.some((known) => known === series);

export type CompanionPlace = {
  readonly rosary: CompanionRosary;
  readonly series: RosarySeries;
  readonly step: number;
};

/** Place quittée en route, tant que l'app reste ouverte. */
let left: { readonly id: string; readonly series: RosarySeries; readonly step: number } | null = null;

export function keepCompanionPlace(place: CompanionPlace | null): void {
  left = place === null || place.step === 0 ? null : { ...place, id: place.rosary.id };
}

export const readChain = ({ rosary, series }: Omit<CompanionPlace, 'step'>): BeadChain =>
  rosary.series[series] ?? rosary.series.joyful;

/**
 * Chapelet que l'adresse demande, à la place où on l'a laissé, ou au mystère demandé.
 * @returns `null` si la bibliothèque n'a pas ce chapelet.
 */
export function openCompanionRosary(
  { rosaries }: Rosaries,
  { series: asked, decade, isMercy, rosaryId }: RosaryRequest,
  seriesOfDay: MysterySeries,
  resumes: boolean,
): CompanionPlace | null {
  const id = isMercy ? 'misericorde' : (rosaryId ?? MARIAN);
  const rosary = rosaries.find((known) => known.id === id);
  if (rosary === undefined) return null;
  const wanted = asked ?? seriesOfDay;
  const series = id === MARIAN && isKnownSeries(wanted) ? wanted : 'joyful';
  if (decade !== null) {
    const step = readChain({ rosary, series }).steps.findIndex(({ mystery }) => mystery === decade - 1);
    return { rosary, series, step: Math.max(0, step) };
  }
  const isLeft = resumes && left !== null && left.id === id && (asked === null || left.series === series);
  return isLeft && left !== null
    ? { rosary, series: left.series, step: left.step }
    : { rosary, series, step: 0 };
}

/** Grains allumés jusqu'à un pas, dans l'ordre. */
export const listLitBeads = (steps: readonly RosaryBeadStep[], step: number): readonly number[] =>
  steps.slice(0, step + 1).map(({ bead }) => bead);

/** « Je vous salue, Marie, 3 sur 10, 1er mystère : L'Annonciation ». */
export function speakBeadStep({ title, count, place }: RosaryBeadStep): string {
  const words = [title, count === null ? '' : `${count.rank} sur ${count.of}`, place];
  return words.filter((word) => word !== '').join(', ');
}

/** Coup senti quand le pas commence : au gros grain, à la fin d'une dizaine, à un petit grain. */
export function selectBeadVibration(
  { beads }: BeadChain,
  { prayers, bead, mystery }: RosaryBeadStep,
): PrayerId {
  if (mystery !== null || beads[bead] === 'g') return prayers.includes('gloria') ? 'gloria-patri' : 'pater';
  return prayers.includes('gloria') ? 'gloria-patri' : 'ave';
}
