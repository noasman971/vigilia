import { useRef, useState } from 'react';
import { announce } from '../../accessibility/announce';
import type { CompanionMystery, Rosaries } from '../../companion/texts';
import { vibrateForPrayer } from '../../device/haptics';
import { forgetRosaryPlace, saveRosaryPlace } from '../../devotions/rosary-place';
import type { MysterySeries } from '../../devotions/rosary-steps';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import {
  findDecadeMystery,
  readChain,
  selectBeadVibration,
  speakBeadStep,
  type CompanionPlace,
} from './companion-steps';
import { isBounce } from './page-gesture';

/**
 * Chapelet en cours, sa place gardée à chaque grain.
 * @param opened Où il s'ouvre.
 * @param onMoved Appelé à chaque pas : la page remonte en haut.
 */
export function useCompanionRosary(opened: CompanionPlace, rosaries: Rosaries, onMoved: () => void) {
  const [place, setPlace] = useState(opened);
  const { settings } = useSettings();
  const movedAt = useRef<number | null>(null);
  const chain = readChain(place);
  const { steps } = chain;
  const readMystery = (mystery: number | null): CompanionMystery | null =>
    mystery === null ? null : (rosaries.mysteries[place.series]?.[mystery] ?? null);
  const findMystery = (rank: number) => readMystery(steps[rank]?.mystery ?? null);
  /** Mystère de la page, et celui de la dizaine qu'on prie, à chacun de ses grains. */
  const mystery = findMystery(place.step);
  const decadeMystery = readMystery(findDecadeMystery(steps, place.step));

  const goTo = (next: CompanionPlace) => {
    setPlace(next);
    const { steps: reached } = readChain(next);
    // À chaque grain : une app que le téléphone arrête ne prévient pas.
    if (settings.resumeReading) {
      saveRosaryPlace(preferences, {
        ...{ rosary: next.rosary.id, series: next.series, step: next.step, savedAt: Date.now() },
        ...{ bead: reached[next.step]?.bead ?? 0, stepCount: reached.length },
      });
    }
    onMoved();
  };
  /** Pas suivant (`1`) ou précédent (`-1`), dit une seule fois. En avançant, le téléphone vibre ; en reculant, jamais. */
  const move = (direction: 1 | -1) => {
    const rank = place.step + direction;
    const reached = steps[rank];
    if (reached === undefined) return;
    movedAt.current = Date.now();
    goTo({ ...place, step: rank });
    if (direction === 1 && settings.rosaryVibration) vibrateForPrayer(selectBeadVibration(chain, rank));
    announce(speakBeadStep(reached, findMystery(rank)?.fruit));
  };
  // Un doigt qui rebondit ne passe pas deux grains, et ne ferme pas l'écran. Le lecteur d'écran, lui, appelle `move`.
  const isTooSoon = () => isBounce(movedAt.current, Date.now());

  return {
    ...{ place, chain, mystery, decadeMystery, move },
    press(direction: 1 | -1) {
      if (!isTooSoon()) move(direction);
    },
    /** Autre série, à la croix. */
    changeSeries: (series: MysterySeries) => goTo({ rosary: place.rosary, series, step: 0 }),
    /** Fin du chapelet : la place s'oublie. */
    finish(onFinish: () => void) {
      if (isTooSoon()) return;
      forgetRosaryPlace(preferences);
      onFinish();
    },
  };
}
