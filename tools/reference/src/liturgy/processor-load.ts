/**
 * Charge du processeur pendant une mesure (ADR 0010, lot L17). Une durée ne se lit pas sans elle : un poste saturé fait
 * dépasser tout budget (`docs/calendrier.md`, « Performance »). Calcul pur, sur deux relevés de `os.cpus()`.
 */
import type { CpuInfo } from 'node:os';

/** Charge due aux autres programmes au-delà de laquelle une mesure est à refaire. */
export const OTHER_PROGRAMS_LOAD_LIMIT = 0.25;

/** Relevé d'un processeur logique : temps passé dans chaque état, en millisecondes. */
type ProcessorTimes = Pick<CpuInfo, 'times'>;

/** Charge pendant une mesure, de 0 à 1. */
export type ProcessorLoad = {
  /** Part du temps où les processeurs logiques ont travaillé, mesure comprise. */
  readonly total: number;
  /** Part qui reste une fois ôté le processeur logique que la mesure occupe au plus. */
  readonly otherPrograms: number;
};

const sumTimes = (processors: readonly ProcessorTimes[], read: (times: CpuInfo['times']) => number) =>
  processors.reduce((sum, { times }) => sum + read(times), 0);

const readAll = (times: CpuInfo['times']) => Object.values(times).reduce((sum, value) => sum + value, 0);

/**
 * Charge entre deux relevés, ou `null` si le système ne donne pas ses compteurs (aucun temps écoulé).
 * @param before Relevé avant la mesure (`os.cpus()`).
 * @param after Relevé après elle.
 */
export function computeProcessorLoad(
  before: readonly ProcessorTimes[],
  after: readonly ProcessorTimes[],
): ProcessorLoad | null {
  const elapsed = sumTimes(after, readAll) - sumTimes(before, readAll);
  if (elapsed <= 0) return null;
  const idle = sumTimes(after, ({ idle }) => idle) - sumTimes(before, ({ idle }) => idle);
  const total = Math.min(1, Math.max(0, 1 - idle / elapsed));
  return { total, otherPrograms: Math.max(0, total - 1 / after.length) };
}

const formatShare = (share: number) => `${Math.round(share * 100)} %`;

/**
 * Ligne de la charge, à côté des durées d'un mode. Au-dessus de la limite, elle dit de refaire la mesure.
 * @param load Charge, ou `null` si elle n'a pas pu être relevée.
 */
export function describeProcessorLoad(load: ProcessorLoad | null): string {
  if (load === null)
    return '- charge du processeur : non relevée ; durées à confirmer sur un poste au repos.';
  const { total, otherPrograms } = load;
  const verdict =
    otherPrograms > OTHER_PROGRAMS_LOAD_LIMIT
      ? 'POSTE CHARGÉ : mesure à refaire au repos'
      : 'poste assez calme';
  return `- charge du processeur pendant la mesure : ${formatShare(total)}, dont environ ${formatShare(otherPrograms)} d'autres programmes ; ${verdict}.`;
}
