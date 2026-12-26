import { useState } from 'react';
import { announce } from '../../accessibility/announce';
import type { PrayerId } from '../../devotions/prayer-catalogue';
import { selectSeriesOfDay } from '../../devotions/rosary-days';
import { ROSARY_FORMS, type RosaryFormId } from '../../devotions/rosary-forms';
import {
  forgetRosaryPlace,
  saveRosaryPlace,
  takeResumableRosaryPlace,
  type RosaryPlace,
} from '../../devotions/rosary-place';
import {
  findDecadeStep,
  findSamePlace,
  isLastRosaryStep,
  moveRosaryStep,
  ROSARY_STEPS,
  type Decade,
  type MysterySeries,
  type RosaryStep,
} from '../../devotions/rosary-steps';
import { vibrateForPrayer } from '../../device/haptics';
import type { RosaryTexts } from '../../library/library-types';
import { useTodayView } from '../../liturgy/use-today-view';
import type { AppSettings } from '../../preferences/settings';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import type { RosaryRequest } from './rosary-request';
import { describeRosaryStep, speakMystery, type RosaryVoice } from './rosary-words';

/** Place en cours : la même, sans son heure, que celle qui se garde. */
type Progress = Omit<RosaryPlace, 'savedAt'>;

/** Chapelet en cours. */
export type RosaryProgress = {
  readonly series: MysterySeries;
  /** Faux : la Miséricorde, sans page de mystère ni série. */
  readonly hasMysteries: boolean;
  readonly step: RosaryStep;
  readonly isFirst: boolean;
  readonly isLast: boolean;
};

const getStep = ({ form, step: rank }: Progress): RosaryStep => {
  const step = ROSARY_STEPS[form][rank];
  if (step === undefined) throw new Error(`Chapelet : pas ${rank} inconnu.`);
  return step;
};

/** Phrase du lecteur d'écran à une place. */
export function speakRosaryPlace(
  { step, series, hasMysteries }: Pick<RosaryProgress, 'step' | 'series' | 'hasMysteries'>,
  voice: RosaryVoice,
): string {
  if (step.kind === 'mystery') return speakMystery(step, series);
  return describeRosaryStep(step, hasMysteries ? series : null, voice).spoken;
}

/**
 * Ce que la main sent quand un pas commence : deux coups devant un mystère et au gros grain, un coup long quand la dizaine
 * est dite, un coup bref sinon.
 */
function selectVibration(step: RosaryStep): PrayerId {
  if (step.kind === 'mystery') return 'pater';
  const [prayer] = step.prayers;
  if (prayer === 'pater' || prayer === 'eternal-father') return 'pater';
  return prayer === 'gloria-patri' || prayer === 'grace' ? 'gloria-patri' : 'ave';
}

/** Vrai si la place gardée est bien ce que l'adresse demande. La Miséricorde ne se rouvre que si elle est demandée. */
function answersRequest(kept: RosaryPlace, { series, decade, isMercy }: RosaryRequest): boolean {
  if (isMercy || kept.form === 'mercy') return isMercy && kept.form === 'mercy';
  return decade === null && (series === null || kept.series === series);
}

/**
 * Où s'ouvre le chapelet : la place gardée si l'adresse ne demande pas autre chose, sinon le mystère demandé. Une place
 * gardée dans une autre forme se retrouve au même grain : un chapelet commencé en latin pendant que les textes français
 * s'installaient, ou l'inverse.
 */
function openRosary(
  request: RosaryRequest,
  mainForm: Exclude<RosaryFormId, 'mercy'>,
  seriesOfDay: MysterySeries,
  resumes: boolean,
): Progress {
  const form = request.isMercy && mainForm !== 'latin' ? 'mercy' : mainForm;
  const steps = ROSARY_STEPS[form];
  const kept = resumes ? takeResumableRosaryPlace(preferences, Date.now()) : null;
  if (kept !== null && answersRequest(kept, request)) {
    return { form, series: kept.series, step: findSamePlace(ROSARY_STEPS[kept.form], steps, kept.step) };
  }
  const step = request.decade === null ? 0 : findDecadeStep(steps, request.decade);
  return { form, series: request.series ?? seriesOfDay, step };
}

/** Série du jour ; joyeuse si le jour ne se calcule pas : la première du Rosaire. */
export function useSeriesOfDay(): MysterySeries {
  const { day } = useTodayView();
  return day === null ? 'joyful' : selectSeriesOfDay(day);
}

/**
 * Chapelet en cours, et sa place gardée à chaque grain.
 * @param rosary Textes de la bibliothèque ; sans eux, le chapelet se dit en latin.
 */
export function useRosary(request: RosaryRequest, rosary: RosaryTexts | null) {
  const { settings, updateSettings } = useSettings();
  const seriesOfDay = useSeriesOfDay();
  const [progress, setProgress] = useState<Progress>(() =>
    openRosary(request, rosary === null ? 'latin' : settings.rosaryForm, seriesOfDay, settings.resumeReading),
  );
  const { form, series, step } = progress;
  const steps = ROSARY_STEPS[form];
  const { hasMysteries } = ROSARY_FORMS[form];
  const voice: RosaryVoice = { rosary, language: rosary === null ? 'latin' : settings.rosaryLanguage };
  const shown: RosaryProgress = {
    ...{ series, hasMysteries, step: getStep(progress) },
    ...{ isFirst: step === 0, isLast: isLastRosaryStep(steps, step) },
  };

  /** Change le chapelet en cours et garde sa place, si « Reprendre là où j'étais » le veut. */
  const keep = (next: Progress) => {
    setProgress(next);
    if (settings.resumeReading) saveRosaryPlace(preferences, { ...next, savedAt: Date.now() });
  };

  return {
    progress: shown,
    voice,
    changeSeries: (changed: MysterySeries) => keep({ ...progress, series: changed }),
    /** Passe au chapelet simplifié ou complet, au même grain. Le choix se garde. */
    changeForm(changed: AppSettings['rosaryForm']) {
      updateSettings({ rosaryForm: changed });
      keep({ ...progress, form: changed, step: findSamePlace(steps, ROSARY_STEPS[changed], step) });
    },
    /** Va droit à un mystère. */
    goToDecade: (decade: Decade) => keep({ ...progress, step: findDecadeStep(steps, decade) }),
    /**
     * Passe au pas suivant (`1`) ou au précédent (`-1`), et le dit une seule fois au lecteur d'écran. En avançant, le
     * téléphone vibre selon la prière qui commence ; en reculant, jamais.
     * @returns Faux au bout du chapelet : rien ne bouge, rien ne se dit.
     */
    move(direction: 1 | -1): boolean {
      const reached = moveRosaryStep(steps, step, direction);
      if (reached === step) return false;
      const next = { ...progress, step: reached };
      const nextStep = getStep(next);
      keep(next);
      if (direction === 1 && settings.rosaryVibration) vibrateForPrayer(selectVibration(nextStep));
      announce(speakRosaryPlace({ step: nextStep, series, hasMysteries }, voice));
      return true;
    },
    /** Revient à la croix, et oublie la place. */
    restart() {
      forgetRosaryPlace(preferences);
      setProgress({ ...progress, step: 0 });
    },
    /** Fin du chapelet : la place s'oublie. */
    finish: () => forgetRosaryPlace(preferences),
  };
}

/** Chapelet en cours, et de quoi le mener. */
export type RosarySession = ReturnType<typeof useRosary>;
