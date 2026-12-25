import { useState } from 'react';
import { announce } from '../../accessibility/announce';
import { forgetRosaryPlace, saveRosaryPlace, takeResumableRosaryPlace } from '../../devotions/rosary-place';
import {
  isLastRosaryStep,
  listRosarySteps,
  moveRosaryStep,
  ROSARY_FORM,
  type MysterySeries,
  type RosaryStep,
} from '../../devotions/rosary-steps';
import { vibrateForPrayer } from '../../device/haptics';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import { describeRosaryStep } from './rosary-words';

const STEPS = listRosarySteps(ROSARY_FORM);

type Progress = { readonly series: MysterySeries; readonly step: number };

/** Chapelet en cours. */
export type RosaryProgress = {
  readonly series: MysterySeries;
  readonly step: RosaryStep;
  readonly isFirst: boolean;
  readonly isLast: boolean;
};

/**
 * Chapelet en cours, et sa place gardée à chaque grain. `progress` vaut `null` tant qu'aucune série n'est choisie :
 * l'app n'en propose pas, et n'en retient aucune d'une fois à l'autre (ADR 0012, point 4, à valider).
 */
export function useRosary() {
  const { settings } = useSettings();
  const [progress, setProgress] = useState<Progress | null>(() =>
    settings.resumeReading ? takeResumableRosaryPlace(preferences, ROSARY_FORM, Date.now()) : null,
  );
  const step = progress === null ? undefined : STEPS[progress.step];

  /** Change le chapelet en cours et garde sa place, si « Reprendre là où j'étais » le veut. */
  const keep = (next: Progress) => {
    setProgress(next);
    if (!settings.resumeReading) return;
    const { series, step: rank } = next;
    saveRosaryPlace(preferences, { form: ROSARY_FORM.id, series, step: rank, savedAt: Date.now() });
  };

  return {
    progress:
      progress === null || step === undefined
        ? null
        : {
            series: progress.series,
            step,
            isFirst: progress.step === 0,
            isLast: isLastRosaryStep(STEPS, progress.step),
          },
    begin: (series: MysterySeries) => keep({ series, step: 0 }),
    changeSeries(series: MysterySeries) {
      if (progress !== null) keep({ ...progress, series });
    },
    /**
     * Passe au grain suivant (`1`) ou au précédent (`-1`), et le dit une seule fois au lecteur d'écran. En avançant, le
     * téléphone vibre selon la prière qui commence ; en reculant, jamais.
     * @returns Faux au bout du chapelet : rien ne bouge, rien ne se dit.
     */
    move(direction: 1 | -1): boolean {
      if (progress === null) return false;
      const rank = moveRosaryStep(STEPS, progress.step, direction);
      const reached = STEPS[rank];
      if (rank === progress.step || reached === undefined) return false;
      keep({ ...progress, step: rank });
      if (direction === 1 && settings.rosaryVibration) vibrateForPrayer(reached.prayer);
      announce(describeRosaryStep(reached, progress.series).spoken);
      return true;
    },
    /** Revient au premier grain, et oublie la place. */
    restart() {
      forgetRosaryPlace(preferences);
      setProgress((current) => (current === null ? null : { ...current, step: 0 }));
    },
    /** Fin du chapelet : la place s'oublie. */
    finish: () => forgetRosaryPlace(preferences),
  };
}
