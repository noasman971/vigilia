import { useState } from 'react';
import { announce } from '../../accessibility/announce';
import { selectSeriesOfDay } from '../../devotions/rosary-days';
import { forgetRosaryPlace, saveRosaryPlace, takeResumableRosaryPlace } from '../../devotions/rosary-place';
import {
  arriveAtRosaryStep,
  findDecadeStep,
  isLastRosaryStep,
  listRosarySteps,
  moveRosaryPosition,
  ROSARY_FORM,
  type MysterySeries,
  type RosaryPosition,
  type RosaryStep,
} from '../../devotions/rosary-steps';
import { vibrateForPrayer } from '../../device/haptics';
import { useTodayView } from '../../liturgy/use-today-view';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import type { RosaryRequest } from './rosary-request';
import { describeMystery, describeRosaryStep, nameMystery } from './rosary-words';

const STEPS = listRosarySteps(ROSARY_FORM);

type Progress = RosaryPosition & { readonly series: MysterySeries };

/** Chapelet en cours. */
export type RosaryProgress = {
  readonly series: MysterySeries;
  readonly step: RosaryStep;
  /** Vrai : la page du mystère, avant les grains de sa dizaine. */
  readonly isMystery: boolean;
  readonly isFirst: boolean;
  readonly isLast: boolean;
};

const getStep = (rank: number): RosaryStep => {
  const step = STEPS[rank];
  if (step === undefined) throw new Error(`Chapelet : pas ${rank} inconnu.`);
  return step;
};

/** Phrase du lecteur d'écran à une place. */
export const speakRosaryPlace = ({ step, isMystery, series }: Omit<RosaryProgress, 'isFirst' | 'isLast'>) =>
  isMystery && step.kind === 'decade'
    ? `${describeMystery(series, step.decade)} : ${nameMystery(series, step.decade)}`
    : describeRosaryStep(step, series).spoken;

/** Où s'ouvre le chapelet : la place gardée si l'adresse ne demande pas autre chose, sinon le mystère demandé. */
function openRosary(request: RosaryRequest, seriesOfDay: MysterySeries, resumes: boolean): Progress {
  const kept = resumes ? takeResumableRosaryPlace(preferences, ROSARY_FORM, Date.now()) : null;
  const isWanted = request.decade === null && (request.series === null || request.series === kept?.series);
  if (kept !== null && isWanted) return { series: kept.series, ...arriveAtRosaryStep(STEPS, kept.step) };
  const step = request.decade === null ? 0 : findDecadeStep(STEPS, request.decade);
  return { series: request.series ?? seriesOfDay, ...arriveAtRosaryStep(STEPS, step) };
}

/** Série du jour ; joyeuse si le jour ne se calcule pas : la première du Rosaire. */
export function useSeriesOfDay(): MysterySeries {
  const { day } = useTodayView();
  return day === null ? 'joyful' : selectSeriesOfDay(day);
}

/** Chapelet en cours, et sa place gardée à chaque grain. */
export function useRosary(request: RosaryRequest) {
  const { settings } = useSettings();
  const seriesOfDay = useSeriesOfDay();
  const [progress, setProgress] = useState<Progress>(() =>
    openRosary(request, seriesOfDay, settings.resumeReading),
  );

  /** Change le chapelet en cours et garde sa place, si « Reprendre là où j'étais » le veut. */
  const keep = (next: Progress) => {
    setProgress(next);
    if (!settings.resumeReading) return;
    const { series, step } = next;
    saveRosaryPlace(preferences, { form: ROSARY_FORM.id, series, step, savedAt: Date.now() });
  };

  const { series, isMystery } = progress;
  const shown: RosaryProgress = {
    series,
    step: getStep(progress.step),
    isMystery,
    isFirst: moveRosaryPosition(STEPS, progress, -1) === progress,
    isLast: isLastRosaryStep(STEPS, progress.step),
  };
  return {
    progress: shown,
    changeSeries: (changed: MysterySeries) => keep({ ...progress, series: changed }),
    /**
     * Passe au grain suivant (`1`) ou au précédent (`-1`), mystères compris, et le dit une seule fois au lecteur d'écran.
     * En avançant, le téléphone vibre selon la prière qui commence ; en reculant, jamais.
     * @returns Faux au bout du chapelet : rien ne bouge, rien ne se dit.
     */
    move(direction: 1 | -1): boolean {
      const reached = moveRosaryPosition(STEPS, progress, direction);
      if (reached === progress) return false;
      const step = getStep(reached.step);
      keep({ ...reached, series });
      if (direction === 1 && settings.rosaryVibration) vibrateForPrayer(step.prayer);
      announce(speakRosaryPlace({ step, isMystery: reached.isMystery, series }));
      return true;
    },
    /** Revient au premier mystère, et oublie la place. */
    restart() {
      forgetRosaryPlace(preferences);
      setProgress({ series, ...arriveAtRosaryStep(STEPS, 0) });
    },
    /** Fin du chapelet : la place s'oublie. */
    finish: () => forgetRosaryPlace(preferences),
  };
}
