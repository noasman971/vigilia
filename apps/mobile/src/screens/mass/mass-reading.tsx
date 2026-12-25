import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useSettings } from '../../preferences/settings-context';
import { ReadingPage } from '../../reading/reading-page';
import type { ReadingController, ReadingMark } from '../../reading/reading-types';
import { useReadingColumn } from '../../reading/use-reading-column';
import { MassActionsProvider, type MassActions } from './mass-actions';
import { noteFollowedMass } from './followed-mass';
import { renderMassBlock } from './mass-block-view';
import { buildMassBlocks, findMarkAt, isInsideFold, type MassBlocks } from './mass-blocks';
import type { ReadyMass } from './mass-content';
import { MassControls, type OpenSheet } from './mass-controls';
import { findRequestedBlock, type PlaceRequest } from './requested-place';
import { useActiveTabPress } from './use-active-tab-press';
import { useMassPlace } from './use-mass-place';
import { useRequestedPlace } from './use-requested-place';
import { useStagedPage } from './use-staged-page';

/** Blocs montés d'abord : un écran et demi au moins, même en petit texte. */
const FIRST_BLOCKS = 30;
/** Page montée d'un coup jusqu'à cette longueur. */
const SHORT_PAGE_BLOCKS = 60;

type MassReadingProps = {
  readonly mass: ReadyMass;
  readonly keepsPreviousVersion: boolean;
  /** Endroit demandé par l'adresse : il passe avant la place à reprendre. */
  readonly placeRequest: PlaceRequest | null;
};

/** Page de lecture d'une messe. Une autre messe demande une autre page (`key`). */
export function MassReading({ mass, keepsPreviousVersion, placeRequest }: MassReadingProps) {
  const { heading, page } = mass;
  const { date, massNumber } = heading;
  const { settings } = useSettings();
  const { language } = settings;
  const { columnWidth, marginIn } = useReadingColumn();
  const controller = useRef<ReadingController>(null);
  const { start, keepPlace } = useMassPlace(date, massNumber);
  const [openingBlockId] = useState(() => findRequestedBlock(page, placeRequest));
  const startBlockId = openingBlockId ?? start?.blockId;
  // Les deux places comptent : « Revenir à » ramène à celle qu'on allait reprendre.
  const [isFoldOpen, setFoldOpen] = useState(() =>
    [startBlockId, start?.blockId].some((blockId) => isInsideFold(page.blocks, blockId)),
  );
  // Les blocs gardent leur identité : un bloc nouveau se redessine, et il y en a 300.
  const whole = useMemo(
    () => buildMassBlocks({ heading, page, language, keepsPreviousVersion, isFoldOpen }),
    [heading, page, language, keepsPreviousVersion, isFoldOpen],
  );
  const { isWhole, whenWhole } = useStagedPage(
    startBlockId !== undefined || whole.blocks.length <= SHORT_PAGE_BLOCKS,
  );
  const shown = useMemo(() => (isWhole ? whole : takeStart(whole)), [isWhole, whole]);
  const [markId, setMarkId] = useState(() => findMarkAt(whole, startBlockId));
  const [returnTarget, setReturnTarget] = useState<ReadingMark | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>({ name: null, sourcePartId: null });
  useEffect(() => noteFollowedMass({ date, massNumber }), [date, massNumber]);
  useActiveTabPress(() => setSheet({ name: 'parts', sourcePartId: null }));
  useRequestedPlace(page, placeRequest, (blockId) => {
    if (isInsideFold(page.blocks, blockId)) setFoldOpen(true);
    controller.current?.goToBlock(blockId);
  });
  const actions = useMassButtons(controller, setSheet, () => setFoldOpen((isOpen) => !isOpen));

  return (
    <MassActionsProvider value={actions}>
      <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
        <ReadingPage
          {...shown}
          color={heading.lampColor}
          renderBlock={renderMassBlock}
          initialPosition={start}
          openingBlockId={openingBlockId}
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
