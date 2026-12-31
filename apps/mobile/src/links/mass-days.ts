/** Prochain jour de chaque messe, et l'ordre de « Lu à la messe » : l'épître et l'évangile, puis le reste. Pur. */
import type { MassLinkPart } from '@vigilia/content-schema';
import type { MassOnChapter } from './chapter-links.ts';

export type MassDay = { readonly date: string; readonly massNumber: number };

/** Prochain jour de chaque formulaire, dans l'année qui vient. */
export type MassDays = ReadonlyMap<string, MassDay>;

type PlannedMass = { readonly massNumber: number; readonly file: string | null };

/** @param dates Jours à regarder, dans l'ordre : le premier vu est gardé. */
export function noteMassDays(days: Map<string, MassDay>, date: string, masses: readonly PlannedMass[]): void {
  for (const { massNumber, file } of masses) {
    if (file !== null && !days.has(file)) days.set(file, { date, massNumber });
  }
}

/** Nom d'une partie dans la liste. */
export const PART_WORDS: Readonly<Record<MassLinkPart, string>> = {
  Lectio: 'Épître',
  Evangelium: 'Évangile',
  Introitus: 'Introït',
  Graduale: 'Chants avant l’évangile',
  Offertorium: 'Offertoire',
  Communio: 'Communion',
  Oratio: 'Lectures avant l’épître',
  Prelude: 'Avant la messe',
  'Post Missam': 'Après la messe',
};

const PART_ORDER = Object.keys(PART_WORDS) as readonly MassLinkPart[];
const READINGS: ReadonlySet<MassLinkPart> = new Set(['Lectio', 'Evangelium']);

export type DatedMass = MassOnChapter & {
  /** `null` : pas dans l'année qui vient. */
  readonly day: MassDay | null;
};

export type SortedMasses = {
  /** Lu comme épître ou évangile. */
  readonly readings: readonly DatedMass[];
  readonly others: readonly DatedMass[];
};

/** La plus proche d'abord ; celles sans jour à la fin. */
export function sortMasses(masses: readonly MassOnChapter[], days: MassDays): SortedMasses {
  const dated = masses.map(({ file, parts }): DatedMass => {
    const sorted = [...parts].sort(
      (one, other) => PART_ORDER.indexOf(one.part) - PART_ORDER.indexOf(other.part),
    );
    return { file, parts: sorted, day: days.get(file) ?? null };
  });
  // Après toute année écrite.
  const readDate = ({ day }: DatedMass) => day?.date ?? '9999';
  dated.sort((one, other) => readDate(one).localeCompare(readDate(other)));
  const isReading = ({ parts }: DatedMass) => parts.some(({ part }) => READINGS.has(part));
  return { readings: dated.filter(isReading), others: dated.filter((mass) => !isReading(mass)) };
}
