import { useMemo, useRef, useState } from 'react';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useSettings } from '../../preferences/settings-context';
import { findMarkAt } from '../../reading/reading-marks';
import { ReadingPage } from '../../reading/reading-page';
import type { ReadingController, ReadingMark } from '../../reading/reading-types';
import { useActiveTabPress } from '../../reading/use-active-tab-press';
import { useReadingColumn } from '../../reading/use-reading-column';
import { FIRST_BLOCKS, SHORT_PAGE_BLOCKS, useStagedPage } from '../../reading/use-staged-page';
import { ReadingControls, type OpenSheet } from '../../sheets/reading-controls';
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
  const { settings, updateSettings } = useSettings();
  const { language } = settings;
  const { columnWidth, marginIn } = useReadingColumn();
  const controller = useRef<ReadingController>(null);
  const { start, keepPlace } = useHourPlace(heading);
  // Les blocs gardent leur identité : un bloc nouveau se redessine.
  const whole = useMemo(
    () => buildHourBlocks({ heading, page, language, keepsPreviousVersion }),
    [heading, page, language, keepsPreviousVersion],
  );
  const { isWhole, whenWhole } = useStagedPage(start !== null || whole.blocks.length <= SHORT_PAGE_BLOCKS);
  // Le début de la page n'a pas de repères : le fil ne se dessine qu'avec toutes ses mesures.
  const shown = useMemo(
    () => (isWhole ? whole : { blocks: whole.blocks.slice(0, FIRST_BLOCKS), marks: [] }),
    [isWhole, whole],
  );
  const [markId, setMarkId] = useState(() => findMarkAt(whole, start?.blockId));
  const [returnTarget, setReturnTarget] = useState<ReadingMark | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>({ name: null, sourcePartId: null });
  useActiveTabPress(() => setSheet({ name: 'parts', sourcePartId: null }));
  const actions = {
    openSource: (sourcePartId: string) => setSheet({ name: 'source', sourcePartId }),
    showLatinOnly: () => {
      controller.current?.captureAnchor();
      updateSettings({ language: 'latin' });
    },
  };
  return (
    <HourActionsProvider value={actions}>
      <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
        <ReadingPage
          {...shown}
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
        color={heading.lampColor}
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
