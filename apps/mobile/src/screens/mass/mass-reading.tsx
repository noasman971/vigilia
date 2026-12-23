import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useSettings } from '../../preferences/settings-context';
import { ReadingPage } from '../../reading/reading-page';
import type { ReadingController, ReadingMark } from '../../reading/reading-types';
import { MassActionsProvider, type MassActions } from './mass-actions';
import { renderMassBlock } from './mass-block-view';
import { buildMassBlocks, findMarkAt, isInsideFold, type MassBlocks } from './mass-blocks';
import type { ReadyMass } from './mass-content';
import { MassControls, type OpenSheet } from './mass-controls';
import { useActiveTabPress } from './use-active-tab-press';
import { useMassPlace } from './use-mass-place';
import { useReadingColumn } from './use-reading-column';
import { useStagedPage } from './use-staged-page';

/** Blocs montés d'abord : un écran et demi au moins, même en petit texte. */
const FIRST_BLOCKS = 30;
/** Page montée d'un coup jusqu'à cette longueur. */
const SHORT_PAGE_BLOCKS = 60;

type MassReadingProps = { readonly mass: ReadyMass; readonly keepsPreviousVersion: boolean };

/** Page de lecture d'une messe. Une autre messe demande une autre page (`key`). */
export function MassReading({ mass, keepsPreviousVersion }: MassReadingProps) {
  const { heading, page } = mass;
  const { settings } = useSettings();
  const { language } = settings;
  const { columnWidth, marginIn } = useReadingColumn();
  const controller = useRef<ReadingController>(null);
  const { start, keepPlace } = useMassPlace(heading.date, heading.massNumber);
  const [isFoldOpen, setFoldOpen] = useState(() => isInsideFold(page.blocks, start?.blockId));
  // Les blocs gardent leur identité : un bloc nouveau se redessine, et il y en a 300.
  const whole = useMemo(
    () => buildMassBlocks({ heading, page, language, keepsPreviousVersion, isFoldOpen }),
    [heading, page, language, keepsPreviousVersion, isFoldOpen],
  );
  const { isWhole, whenWhole } = useStagedPage(start !== null || whole.blocks.length <= SHORT_PAGE_BLOCKS);
  const shown = useMemo(() => (isWhole ? whole : takeStart(whole)), [isWhole, whole]);
  const [markId, setMarkId] = useState(() => findMarkAt(whole, start?.blockId));
  const [returnTarget, setReturnTarget] = useState<ReadingMark | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>({ name: null, sourcePartId: null });
  useActiveTabPress(() => setSheet({ name: 'parts', sourcePartId: null }));
  const actions = useMassButtons(controller, setSheet, () => setFoldOpen((isOpen) => !isOpen));

  return (
    <MassActionsProvider value={actions}>
      <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
        <ReadingPage
          {...shown}
          color={heading.lampColor}
          renderBlock={renderMassBlock}
          initialPosition={start}
          onPositionChange={keepPlace}
          controllerRef={controller}
          onMarkChange={setMarkId}
          onReturnTargetChange={setReturnTarget}
        />
      </PrayerMetricsProvider>
      <MassControls
        heading={heading}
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
    </MassActionsProvider>
  );
}

/** Début de la page, sans repères : le fil ne se dessine qu'avec toutes ses mesures. */
const takeStart = ({ blocks }: MassBlocks): MassBlocks => ({
  blocks: blocks.slice(0, FIRST_BLOCKS),
  marks: [],
});

/** Boutons posés dans le texte. */
function useMassButtons(
  controller: { readonly current: ReadingController | null },
  setSheet: (sheet: OpenSheet) => void,
  toggleFold: () => void,
): MassActions {
  const router = useRouter();
  const { updateSettings } = useSettings();
  return {
    chooseMass: (massNumber) => router.setParams({ messe: String(massNumber) }),
    openSource: (sourcePartId) => setSheet({ name: 'source', sourcePartId }),
    toggleFold,
    showLatinOnly: () => {
      controller.current?.captureAnchor();
      updateSettings({ language: 'latin' });
    },
  };
}
