import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMassWords } from '../../companion/use-texts';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useSettings } from '../../preferences/settings-context';
import { ReadingPage } from '../../reading/reading-page';
import { findMarkAt, findMarkBlocks } from '../../reading/reading-marks';
import type { ReadingController, ReadingMark } from '../../reading/reading-types';
import { useActiveTabPress } from '../../reading/use-active-tab-press';
import { useReadingColumn } from '../../reading/use-reading-column';
import { FIRST_BLOCKS, SHORT_PAGE_BLOCKS, useStagedPage } from '../../reading/use-staged-page';
import { ReadingControls, type OpenSheet } from '../../sheets/reading-controls';
import { useAppTheme } from '../../theme/app-theme';
import { MassActionsProvider, type MassActions } from './mass-actions';
import { noteFollowedMass } from './followed-mass';
import { renderMassBlock } from './mass-block-view';
import { buildMassBlocks, isInsideFold, type MassBlocks } from './mass-blocks';
import type { ReadyMass } from './mass-content';
import { findRequestedBlock, type PlaceRequest } from './requested-place';
import { useMassPlace } from './use-mass-place';
import { useRequestedPlace } from './use-requested-place';

type MassReadingProps = {
  readonly mass: ReadyMass;
  readonly keepsPreviousVersion: boolean;
  /** Endroit demandé par l'adresse : il passe avant la place à reprendre. */
  readonly placeRequest: PlaceRequest | null;
};

/** Page de lecture d'une messe. Une autre messe demande une autre page (`key`). */
export function MassReading({ mass, keepsPreviousVersion, placeRequest }: MassReadingProps) {
  const { heading, page, companionAnchors } = mass;
  const words = useMassWords();
  const { date, massNumber } = heading;
  const { settings } = useSettings();
  const { language, massForm, showGestures, showExplanations, showServerCues, showRubrics } = settings;
  const { name: themeName } = useAppTheme();
  // « Église » n'a aucune image : une gravure y laisserait un blanc.
  const showEngravings = settings.showEngravings && themeName !== 'church';
  const { columnWidth, marginIn } = useReadingColumn();
  const controller = useRef<ReadingController>(null);
  const { start, keepPlace } = useMassPlace(date, massNumber);
  const [openingBlockId] = useState(() => findRequestedBlock(page, placeRequest));
  // Les deux places comptent : « Revenir à » ramène à celle qu'on allait reprendre.
  const [isFoldOpen, setFoldOpen] = useState(() =>
    [openingBlockId ?? undefined, start?.blockId].some((blockId) => isInsideFold(page.blocks, blockId)),
  );
  // Les blocs gardent leur identité : un bloc nouveau se redessine, et il y en a 300.
  const companion = useMemo(
    () =>
      companionAnchors === null || words === null
        ? null
        : {
            ...{ anchors: companionAnchors, words },
            settings: { language, massForm, showGestures, showExplanations, showServerCues, showRubrics },
          },
    [
      companionAnchors,
      words,
      language,
      massForm,
      showGestures,
      showExplanations,
      showServerCues,
      showRubrics,
    ],
  );
  const whole = useMemo(
    () => buildMassBlocks({ heading, page, keepsPreviousVersion, isFoldOpen, showEngravings, companion }),
    [heading, page, keepsPreviousVersion, isFoldOpen, showEngravings, companion],
  );
  const postures = useMemo(() => findPostures(whole), [whole]);
  const findShown = (id: string) => whole.standIns.get(id) ?? id;
  const shownOpeningId = openingBlockId == null ? undefined : findShown(openingBlockId);
  const startBlockId = shownOpeningId ?? start?.blockId;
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
    controller.current?.goToBlock(findShown(blockId));
  });
  const actions = useMassButtons(setSheet, () => setFoldOpen((isOpen) => !isOpen));

  return (
    <MassActionsProvider value={actions}>
      <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
        <ReadingPage
          {...shown}
          color={heading.lampColor}
          renderBlock={renderMassBlock}
          initialPosition={start}
          openingBlockId={shownOpeningId}
          onPositionChange={keepPlace}
          controllerRef={controller}
          onMarkChange={setMarkId}
          onReturnTargetChange={setReturnTarget}
        />
      </PrayerMetricsProvider>
      <ReadingControls
        tab="mass"
        title="Parties de la messe"
        parts={page.parts}
        marks={whole.marks}
        markId={markId}
        postures={postures}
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

/** Une attitude change au plus tard quelques blocs après le titre de sa partie. */
const POSTURE_REACH = 4;

/** Attitude à chaque repère : la dernière dite avant lui, ou celle que sa partie dit en s'ouvrant. */
function findPostures({ blocks, marks }: MassBlocks): ReadonlyMap<string, string> {
  const places = findMarkBlocks(marks, blocks);
  const postures = new Map<string, string>();
  marks.forEach(({ id }, index) => {
    const reach = blocks.slice(0, (places[index] ?? 0) + POSTURE_REACH);
    const last = reach.findLast((block) => block.kind === 'posture');
    if (last?.kind === 'posture') postures.set(id, last.text);
  });
  return postures;
}

/** Début de la page, sans repères : le fil ne se dessine qu'avec toutes ses mesures. */
const takeStart = ({ blocks, standIns }: MassBlocks): MassBlocks => ({
  standIns,
  blocks: blocks.slice(0, FIRST_BLOCKS),
  marks: [],
});

/** Boutons posés dans le texte. */
function useMassButtons(setSheet: (sheet: OpenSheet) => void, toggleFold: () => void): MassActions {
  const router = useRouter();
  return {
    chooseMass: (massNumber) => router.setParams({ messe: String(massNumber) }),
    openSource: (sourcePartId) => setSheet({ name: 'source', sourcePartId }),
    toggleFold,
  };
}
