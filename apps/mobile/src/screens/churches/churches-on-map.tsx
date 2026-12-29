import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useDerivedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ChurchDirectory } from '../../churches/church-directory';
import { countFilters, NO_FILTER, type ChurchFilter } from '../../churches/church-filter';
import { measureDistance } from '../../churches/church-geometry';
import type { ChurchSource, Place } from '../../churches/church-types';
import {
  centerOn,
  describeSeen,
  fitCamera,
  readSeenCenter,
  zoomCamera,
  type Camera,
  type MapCover,
  type MapSize,
} from '../../churches/map-camera';
import type { SearchAnswers } from '../../churches/town-search';
import { changeDiary } from '../../companion/use-diary';
import type { Library } from '../../library/library-types';
import { PageTabs } from '../../navigation/page-tabs';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { useGoBack } from '../../navigation/use-go-back';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { MAP_SHADOW, SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Fade } from '../../ui/fade';
import { Icon } from '../../ui/icon';
import { useKeyboardHeight } from '../../ui/keyboard-room';
import { PAGE_MARGIN, PageText } from '../../ui/page';
import { PillButton, RoundButton } from '../../ui/pills';
import { Screen } from '../../ui/screen';
import { ChurchAnswers } from './church-answers';
import { MapSources } from './church-credits';
import { PAGE, SilentList, VisitList } from './church-list';
import { ChurchMap } from './church-map';
import { ChurchPeek, type ChosenChurch } from './church-peek';
import { FilterBar } from './filter-bar';
import { FilterSheet } from './filter-sheet';
import { describeEmptiness, describeShown, writeShownCount } from './filter-words';
import { locateMe } from './locate-me';
import { MapPanel, usePanelMotion } from './map-panel';
import { LEAST_HEIGHT, MapTools, TOOLS_HEIGHT } from './map-tools';
import { frameStart, isInView, openGroup, sortChurches, widenToMatch, type MapView } from './map-visits';
import { NearestChurchCard } from './next-confession-card';
import { measurePanel, selectCoverHeight } from './panel-heights';
import { PeekRise, usePeekLift } from './peek-rise';
import { PlaceInput } from './place-field';
import { SidePanel, SIDE_WIDTH } from './side-panel';
import { useChurchFilter } from './use-church-filter';
import { useChurchesOnMap, type ListedChurches } from './use-shown-churches';
import { useMapBoard } from './use-map-board';

/** De loin, la carte compte les églises de ces relevés sans les ouvrir. */
const COUNTED_SOURCES: readonly ChurchSource[] = ['c', 'l', 'e'];
/** Un appui sur « + » ou « − ». */
const ZOOM = { closer: 0.55, wider: 1.8 } as const;
/** Un toucher sur le fond, vu de loin : on s'en approche. */
const FAR_TAP = 0.35;
/** Une église cherchée par son nom : la carte la montre dans son quartier, en km. */
const FOUND_REACH = 2;
/** Hauteurs supposées avant la première mesure, à la taille de texte normale. */
const GUESS = { header: 84, peek: 250 } as const;
/** Place des mots en tête du panneau : moins, et le bouton passe dessous. */
const WORDS_WIDTH = 150;
const VEIL = { heightRatio: 1.6, fullFrom: 0.6 } as const;

export type MapSearch = {
  readonly typed: string;
  readonly answers: SearchAnswers | null;
  readonly onType: (typed: string) => void;
};

type ChurchesOnMapProps = {
  readonly library: Library;
  readonly directory: ChurchDirectory;
  readonly place: Place;
  readonly search: MapSearch;
};

/** La carte prend tout l'écran ; la liste est un panneau tiré du bas, ou une colonne sur un écran large. */
export function ChurchesOnMap({ library, directory, place, search }: ChurchesOnMapProps) {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  const { top: safeTop } = useSafeAreaInsets();
  const { tabSpace } = useBottomSpace();
  const { isWide, fontScale } = shape;
  const [isTyping, setTyping] = useState(false);
  const size = useSteadySize(
    { width: shape.width - (isWide ? SIDE_WIDTH : 0), height: shape.height - tabSpace },
    isTyping,
  );
  const [topHeight, setTopHeight] = useState(safeTop + 2 * TARGET.normal + 4 * SPACE[2]);
  const [headerHeight, setHeaderHeight] = useState(Math.ceil(GUESS.header * fontScale));
  const [peekHeight, setPeekHeight] = useState(Math.ceil(GUESS.peek * fontScale));
  const heights = useMemo(
    () => measurePanel({ room: size.height, top: topHeight, header: headerHeight }),
    [size.height, topHeight, headerHeight],
  );
  const [chosenId, setChosenId] = useState<string | null>(null);
  const hasChosen = chosenId !== null;
  const panel = usePanelMotion(heights, hasChosen);
  const peekLift = usePeekLift(hasChosen ? peekHeight : 0);
  const { middle } = heights;
  const lift = useDerivedValue(() =>
    isWide ? 0 : Math.max(Math.min(panel.height.get(), middle), peekLift.get()),
  );

  const choice = useChurchFilter();
  const { filter } = choice;
  const describeCover = (isPeeking: boolean): MapCover => ({
    top: topHeight,
    bottom: isWide ? 0 : isPeeking ? peekHeight : selectCoverHeight(panel.position, heights),
    ...{ left: 0, right: 0 },
  });
  const { bottom } = describeCover(hasChosen);
  const cover = useMemo(() => ({ top: topHeight, bottom, left: 0, right: 0 }), [topHeight, bottom]);
  const frame = (from: Place) => frameStart(directory, from, filter, size, cover);
  const { board, goTo, adjust, follow, arrive } = useMapBoard(() => frame(place), size, cover);
  const view = useMemo((): MapView => ({ camera: board.settled, size, cover }), [board.settled, size, cover]);

  // Un lieu choisi, ou retrouvé par « Autour de moi » : la carte y va, même si c'est le même qu'avant.
  const [framed, setFramed] = useState(place);
  const [asked, setAsked] = useState<Place | null>(null);
  const target = asked ?? (place.lat !== framed.lat || place.lon !== framed.lon ? place : null);
  if (target !== null) {
    setFramed(place);
    setAsked(null);
    setChosenId(null);
    goTo(frame(target));
  }

  // La fiche d'une église cacherait les réponses au filtre qu'on vient de choisir.
  const [answeredFilter, setAnsweredFilter] = useState(filter);
  if (answeredFilter !== filter) {
    setAnsweredFilter(filter);
    setChosenId(null);
  }

  const shown = useChurchesOnMap({ directory, place, filter, view, camera: board.camera });
  const { now, list, isFar, timeZone, today } = shown;
  const chosen = useChosenChurch(directory, place, chosenId, now);
  const [shownCount, setShownCount] = useState(PAGE);
  const [countedView, setCountedView] = useState(view);
  if (countedView !== view) {
    setCountedView(view);
    setShownCount(PAGE);
  }
  const [nowhere, setNowhere] = useState<Nowhere | null>(null);
  const isNowhere = nowhere !== null && nowhere.filter === filter && nowhere.camera === board.settled;
  const [isFiltering, setFiltering] = useState(false);
  const [isShowingSources, setShowingSources] = useState(false);

  const close = () => setChosenId(null);
  const stopSearching = () => {
    Keyboard.dismiss();
    search.onType('');
  };
  const openChurch = (id: string) => {
    setChosenId(id);
    const church = directory.find(id);
    const peeking = { ...view, camera: board.camera, cover: describeCover(true) };
    if (church !== null && !isInView(church, peeking))
      goTo(centerOn(church, board.camera.reach, size, peeking.cover));
  };
  const zoom = (factor: number) =>
    adjust((aim) => centerOn(readSeenCenter(aim, size, cover), zoomCamera(aim, factor).reach, size, cover));
  const widen = () => {
    const wider = widenToMatch(directory, view, filter, place, now);
    if (wider === null) setNowhere({ filter, camera: board.settled });
    else goTo(wider);
  };
  useBackStep(hasChosen, close);
  useBackStep(search.answers !== null, stopSearching);

  const isDefault = countFilters(filter) === 0 && isInView(place, view);
  const header = <PanelHeader {...{ list, isFar, filter }} onClear={choice.clear} />;
  const content =
    list.count === 0 ? (
      <EmptyView words={describeEmptiness(filter)} {...{ isNowhere }} onWiden={widen} />
    ) : isFar ? null : (
      <>
        {isDefault && <NearestChurchCard directory={directory} place={place} />}
        <VisitList
          visits={list.visits}
          shownCount={shownCount}
          timesDate={directory.timesDate}
          onMore={() => setShownCount((count) => count + PAGE)}
        />
        <SilentList
          churches={list.silent}
          {...{ place, shownCount }}
          onMore={() => setShownCount((count) => count + PAGE)}
        />
      </>
    );
  const peek = (church: ChosenChurch) => (
    <ChurchPeek
      chosen={church}
      directory={directory}
      room={isWide ? undefined : size.height - topHeight}
      onClose={close}
      onHeight={setPeekHeight}
    />
  );
  const { answers } = search;
  const sources = new Set(
    isFar
      ? COUNTED_SOURCES
      : [...list.visits.map(({ church }) => church), ...list.silent].map(({ source }) => source),
  );
  const seenHeight = describeSeen(size, cover).height;
  return (
    <Screen>
      <GestureHandlerRootView style={[styles.row, settings.hand === 'left' && styles.leftHand]}>
        <View style={styles.map}>
          <View
            style={StyleSheet.absoluteFill}
            accessibilityElementsHidden={answers !== null}
            importantForAccessibility={answers === null ? 'auto' : 'no-hide-descendants'}
          >
            <ChurchMap
              {...{ library, board, place }}
              churches={shown.churches}
              kinds={shown.kinds}
              farPoints={shown.farPoints}
              chosen={chosen === null ? null : { church: chosen.church, kind: chooseKind(chosen) }}
              label={`Carte des églises. La liste est ${isWide ? 'à côté' : 'dessous'}.`}
              onFollow={follow}
              onArrive={arrive}
              onChurch={openChurch}
              onGroup={(group) => {
                const opened = openGroup(group, { ...view, camera: board.camera });
                if (opened !== null) goTo(opened);
                // La carte ne peut plus les séparer : la liste les nomme.
                else panel.moveTo('high');
              }}
              onGround={(point) => {
                if (hasChosen) close();
                else if (isFar) {
                  const reach = (board.camera.reach * describeSeen(size, cover).width) / size.width;
                  goTo(fitCamera({ ...point, reach: reach * FAR_TAP }, size, cover));
                }
              }}
            />
            {seenHeight >= LEAST_HEIGHT * fontScale && (
              <MapTools
                reach={board.camera.reach}
                width={size.width}
                lift={lift}
                hasZoom={seenHeight >= TOOLS_HEIGHT}
                onCloser={() => zoom(ZOOM.closer)}
                onWider={() => zoom(ZOOM.wider)}
                onLocate={() => void locateMe().then(setAsked)}
                onOpenSources={() => setShowingSources(true)}
              />
            )}
            {!isWide && (
              <>
                <MapPanel
                  {...{ panel, heights, header }}
                  isHidden={hasChosen}
                  onHeaderHeight={setHeaderHeight}
                >
                  {content}
                </MapPanel>
                <PeekRise chosen={chosen} height={peekHeight} lift={peekLift}>
                  {peek}
                </PeekRise>
              </>
            )}
          </View>
          {answers !== null && (
            <AnswersPage top={safeTop + TARGET.normal + 3 * SPACE[2]}>
              <ChurchAnswers
                {...answers}
                onPlace={(found) => {
                  stopSearching();
                  changeDiary((diary) => ({ ...diary, place: found }));
                  setAsked(found);
                }}
                onChurch={({ id, lat, lon }) => {
                  stopSearching();
                  setChosenId(id);
                  const reach = Math.min(board.camera.reach, FOUND_REACH);
                  goTo(fitCamera({ lat, lon, reach }, size, describeCover(true)));
                }}
              />
            </AnswersPage>
          )}
          <MapHeader
            {...{ place, search, safeTop }}
            onFocusChange={setTyping}
            onBack={answers === null ? null : stopSearching}
            onHeight={setTopHeight}
          >
            <FilterBar
              {...{ filter, today }}
              isOnMap
              onChange={choice.change}
              onTraditional={choice.setTraditional}
              onOpen={() => setFiltering(true)}
            />
          </MapHeader>
        </View>
        {isWide && (
          <SidePanel top={safeTop} header={chosen === null ? header : null}>
            {chosen === null ? content : peek(chosen)}
          </SidePanel>
        )}
      </GestureHandlerRootView>
      <PageTabs />
      <FilterSheet
        visible={isFiltering}
        {...{ filter, timeZone, now }}
        count={list.count}
        onChange={choice.change}
        onTraditional={choice.setTraditional}
        onClear={choice.clear}
        onClose={() => setFiltering(false)}
      />
      <MapSources
        visible={isShowingSources}
        hasMap
        sources={sources}
        timesDate={directory.timesDate}
        onClose={() => setShowingSources(false)}
      />
    </Screen>
  );
}

type Nowhere = { readonly filter: ChurchFilter; readonly camera: Camera };

/** Taille de la carte. Le clavier d'Android réduit la fenêtre : elle garde la sienne tant qu'on écrit. */
function useSteadySize({ width, height }: MapSize, isHeld: boolean): MapSize {
  const [size, setSize] = useState<MapSize>({ width, height });
  const hasTurned = width !== size.width;
  if (hasTurned || (!isHeld && height !== size.height)) setSize({ width, height });
  return size;
}

/** « Retour » du téléphone : il ferme d'abord ce qui est ouvert sur la carte. */
function useBackStep(isOpen: boolean, close: () => void) {
  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  });
}

/** L'église touchée, et sa prochaine confession quels que soient les filtres. */
function useChosenChurch(
  directory: ChurchDirectory,
  place: Place,
  chosenId: string | null,
  now: Date,
): ChosenChurch | null {
  return useMemo(() => {
    const church = chosenId === null ? null : directory.find(chosenId);
    if (church === null) return null;
    const [visit = null] = sortChurches(directory, [church], NO_FILTER, place, now).visits;
    return { church, visit, distance: measureDistance(church, place) };
  }, [directory, place, chosenId, now]);
}

const chooseKind = ({ visit }: ChosenChurch) => (visit === null ? 'silent' : visit.isNow ? 'now' : 'timed');

type PanelHeaderProps = {
  readonly list: ListedChurches;
  readonly isFar: boolean;
  readonly filter: ChurchFilter;
  readonly onClear: () => void;
};

/** En tête de la liste : combien d'églises la carte montre, et de quoi ôter les filtres. */
function PanelHeader({ list: { visits, count }, isFar, filter, onClear }: PanelHeaderProps) {
  const detail = count === 0 ? '' : describeShown({ timed: visits.length, count, isFar, filter });
  return (
    <View pointerEvents="box-none" style={styles.header}>
      <View pointerEvents="none" style={styles.headerWords}>
        <AppText type="block" heading testID="panel-count">
          {writeShownCount(count)}
        </AppText>
        {detail !== '' && (
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {detail}
          </AppText>
        )}
      </View>
      {countFilters(filter) > 0 && <PillButton label="Tout effacer" onPress={onClear} />}
    </View>
  );
}

type EmptyViewProps = {
  readonly words: string;
  /** Vrai : même en élargissant, rien. */
  readonly isNowhere: boolean;
  readonly onWiden: () => void;
};

function EmptyView({ words, isNowhere, onWiden }: EmptyViewProps) {
  if (isNowhere) {
    return <PageText>Aucune église ne répond, même en élargissant la carte. Ôtez un filtre.</PageText>;
  }
  return (
    <View style={styles.empty}>
      <PageText>{words}</PageText>
      <View style={styles.emptyButton}>
        <PillButton isMain label="Élargir la carte" onPress={onWiden} />
      </View>
    </View>
  );
}

/** Réponses à ce qu'on tape, par-dessus la carte ; le clavier ne couvre pas les dernières. */
function AnswersPage({ top, children }: { readonly top: number; readonly children: ReactNode }) {
  const { colors } = useAppTheme();
  const keyboard = useKeyboardHeight(true);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: top, paddingBottom: SPACE[7] + keyboard }}
      >
        {children}
      </ScrollView>
    </View>
  );
}

type MapHeaderProps = {
  readonly place: Place;
  readonly search: MapSearch;
  readonly safeTop: number;
  readonly onFocusChange: (isFocused: boolean) => void;
  /** Ferme les réponses ; `null` : « Retour » quitte l'écran. */
  readonly onBack: (() => void) | null;
  readonly onHeight: (height: number) => void;
  /** Les pastilles ; elles laissent la place aux réponses. */
  readonly children: ReactNode;
};

/** En haut de la carte : « Retour », la recherche, et les filtres. */
function MapHeader(props: MapHeaderProps) {
  const { place, search, safeTop, onFocusChange, onBack, onHeight, children } = props;
  const goBack = useGoBack();
  const { colors } = useAppTheme();
  const hasFilters = search.answers === null;
  return (
    <>
      <View pointerEvents="none" style={[styles.veil, { height: safeTop * VEIL.heightRatio }]}>
        <Fade color={colors.background} to={VEIL.fullFrom} style={styles.upsideDown} />
      </View>
      <View
        pointerEvents="box-none"
        onLayout={({ nativeEvent: { layout } }) => {
          if (hasFilters) onHeight(Math.ceil(layout.height));
        }}
        style={[styles.top, { paddingTop: safeTop + SPACE[1] }]}
      >
        <View style={styles.field}>
          <PlaceInput
            placeName={place.name}
            value={search.typed}
            onChange={search.onType}
            onFocusChange={onFocusChange}
            before={<RoundButton icon="arrowLeft" label="Retour" onPress={onBack ?? goBack} />}
            after={
              <View style={styles.searchSign}>
                <Icon name="search" color={colors.inkSoft} />
              </View>
            }
            style={{ backgroundColor: colors.background, boxShadow: MAP_SHADOW.button }}
          />
        </View>
        {hasFilters && children}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  leftHand: { flexDirection: 'row-reverse' },
  map: { flex: 1, overflow: 'hidden' },
  veil: { position: 'absolute', left: 0, right: 0, top: 0 },
  upsideDown: { transform: [{ scaleY: -1 }] },
  top: { position: 'absolute', left: 0, right: 0, top: 0, gap: SPACE[2], paddingBottom: SPACE[2] },
  field: { flexDirection: 'row', marginHorizontal: PAGE_MARGIN },
  searchSign: { paddingHorizontal: SPACE[4] },
  // Par-dessus la poignée du panneau : ses mots laissent passer le doigt, son bouton le prend.
  header: {
    zIndex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: SPACE[4],
    rowGap: SPACE[2],
    paddingHorizontal: SPACE[5],
  },
  headerWords: { flexGrow: 1, flexShrink: 1, flexBasis: WORDS_WIDTH, gap: 2 },
  empty: { gap: SPACE[4] },
  emptyButton: { flexDirection: 'row', paddingHorizontal: SPACE[5] },
});
