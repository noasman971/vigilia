import { useMemo, useRef, useState } from 'react';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useLightCandle } from '../../personal/use-personal';
import { useSettings } from '../../preferences/settings-context';
import { findMarkAt } from '../../reading/reading-marks';
import { ReadingPage } from '../../reading/reading-page';
import type { ReadingController, ReadingMark } from '../../reading/reading-types';
import { useReadingColumn } from '../../reading/use-reading-column';
import { planStagesFrom } from '../../reading/page-stages';
import { useStagedPage } from '../../reading/use-staged-page';
import { ReadingControls, type OpenSheet } from '../../sheets/reading-controls';
import { useAppTheme } from '../../theme/app-theme';
import { HourActionsProvider } from './hour-actions';
import { renderHourBlock } from './hour-block-view';
import { buildHourBlocks } from './hour-blocks';
import type { ReadyHour } from './hour-content';
import { nameHour } from './hours';
import { useHourPlace } from './use-hour-place';

type HourReadingProps = {
  readonly hour: ReadyHour;
  readonly keepsPreviousVersion: boolean;
};

/** Page de lecture d'une heure. Une autre heure, ou un autre jour, demande une autre page (`key`). */
export function HourReading({ hour: { heading, page }, keepsPreviousVersion }: HourReadingProps) {
  const { settings } = useSettings();
  const { name: themeName } = useAppTheme();
  // « Église » n'a aucune image : une gravure y laisserait un blanc.
  const showEngravings = settings.showEngravings && themeName !== 'church';
  const { columnWidth, marginIn } = useReadingColumn();
  const controller = useRef<ReadingController>(null);
  const { start, keepPlace } = useHourPlace(heading);
  useLightCandle();
  // Les blocs gardent leur identité : un bloc nouveau se redessine.
  const whole = useMemo(
    () => buildHourBlocks({ heading, page, showEngravings, keepsPreviousVersion }),
    [heading, page, showEngravings, keepsPreviousVersion],
  );
  const { shownCount, isWhole, whenWhole } = useStagedPage(() =>
    planStagesFrom(whole.blocks, start?.blockId),
  );
  // Le début de la page n'a pas de repères : le fil ne se dessine qu'avec toutes ses mesures.
  const shown = useMemo(
    () => (isWhole ? whole : { blocks: whole.blocks.slice(0, shownCount), marks: [] }),
    [isWhole, whole, shownCount],
  );
  const [markId, setMarkId] = useState(() => findMarkAt(whole, start?.blockId));
  const [returnTarget, setReturnTarget] = useState<ReadingMark | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>({ name: null, sourcePartId: null });
  const actions = {
    openSource: (sourcePartId: string) => setSheet({ name: 'source', sourcePartId }),
  };
  return (
    <HourActionsProvider value={actions}>
      <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
        <ReadingPage
          {...shown}
          openingMarks={whole.marks}
          color={heading.lampColor}
          renderBlock={renderHourBlock}
          initialPosition={start}
          onPositionChange={keepPlace}
          controllerRef={controller}
          onMarkChange={setMarkId}
          onReturnTargetChange={setReturnTarget}
        />
      </PrayerMetricsProvider>
      <ReadingControls
        tab="office"
        title={`Parties : ${nameHour(heading.hour)}`}
        parts={page.parts}
        marks={whole.marks}
        markId={markId}
        returnTarget={returnTarget}
        sheet={sheet}
        onOpenSheet={setSheet}
        command={(run) =>
          whenWhole(() => {
            if (controller.current !== null) run(controller.current);
          })
        }
      />
    </HourActionsProvider>
  );
}
