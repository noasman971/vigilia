import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ChurchDirectory } from '../../churches/church-directory';
import { writeDistance } from '../../churches/church-geometry';
import type { Church, ChurchSource, Place } from '../../churches/church-types';
import { zoomCamera, type Camera, type MapSize } from '../../churches/map-camera';
import { hasMapGround } from '../../churches/map-tiles';
import { changeDiary, useDiary } from '../../companion/use-diary';
import type { Library } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { PAGE_MARGIN, PageText, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';
import { SwitchRow } from '../../ui/switch-row';
import { countWords } from '../confession/fault-words';
import { MapSources, SourcesLink } from './church-credits';
import { PAGE, SilentList, VisitList } from './church-list';
import { ChurchMap, describeMapSize, isCrowded } from './church-map';
import { DayChoice } from './day-choice';
import {
  countInView,
  findTimeZone,
  frameStart,
  isFarView,
  listDrawnChurches,
  listVisits,
  selectInView,
  type VisitFilter,
} from './map-visits';
import { useMinute } from './use-churches';

const NO_CHURCHES: readonly Church[] = [];
/** De loin, la carte compte les églises de ces relevés sans les ouvrir. */
const COUNTED_SOURCES: readonly ChurchSource[] = ['c', 'l', 'e'];
/** « Chercher plus loin » double la distance. */
const WIDER = 2;

type MapAndListProps = {
  readonly library: Library;
  readonly directory: ChurchDirectory;
  readonly place: Place;
};

type Look = VisitFilter & { readonly camera: Camera; readonly size: MapSize; readonly hasMap: boolean };

/** Églises que montre l'écran : seules celles du cadre et de son bord se calculent. */
function useShownChurches({ directory, place }: Omit<MapAndListProps, 'library'>, look: Look) {
  const { camera, size, day, onlyTraditional, hasMap } = look;
  const now = useMinute();
  const isFar = useMemo(
    () => !onlyTraditional && isFarView(directory, camera, size),
    [directory, camera, size, onlyTraditional],
  );
  const churches = useMemo(() => {
    if (onlyTraditional) return directory.listTraditional();
    if (isFar) return NO_CHURCHES;
    return hasMap ? listDrawnChurches(directory, camera, size) : directory.loadAround(camera, camera.reach);
  }, [directory, camera, size, isFar, onlyTraditional, hasMap]);
  const timed = useMemo(
    () => listVisits(directory, churches, { day, onlyTraditional }, place, now),
    [directory, churches, day, onlyTraditional, place, now],
  );
  // Un jour choisi ne garde que les églises où l'on confesse ce jour-là.
  const others = useMemo(() => {
    if (day !== null || onlyTraditional) return NO_CHURCHES;
    const ids = new Set(timed.map(({ shownId }) => shownId));
    return churches.filter(({ id }) => !ids.has(id));
  }, [churches, timed, day, onlyTraditional]);
  const drawn = useMemo(() => [...timed.map(({ church }) => church), ...others], [timed, others]);
  const silentIds = useMemo(() => new Set(others.map(({ id }) => id)), [others]);
  const frame = hasMap ? size : null;
  const visits = useMemo(() => selectInView(timed, camera, frame), [timed, camera, frame]);
  const silent = useMemo(
    () =>
      selectInView(
        others.map((church) => ({ church })),
        camera,
        frame,
      ).map(({ church }) => church),
    [others, camera, frame],
  );
  const timeZone = useMemo(() => findTimeZone(churches, camera), [churches, camera]);
  return { now, isFar, timeZone, visits, silent, drawn, silentIds };
}

/** Les églises d'autour : sur une carte et dans une liste, ou dans la liste seule si la bibliothèque n'a pas de fond de carte. */
export function MapAndList({ library, directory, place }: MapAndListProps) {
  const { shape } = useAppTheme();
  const { onlyTraditional } = useDiary();
  const width = Math.min(shape.width - 2 * PAGE_MARGIN, 620);
  const hasMap = useMemo(() => hasMapGround(library, place), [library, place]);
  // Sans carte, un carré : la liste cherche aussi loin de chaque côté.
  const size = useMemo(() => (hasMap ? describeMapSize(width) : { width, height: width }), [hasMap, width]);
  const [camera, setCamera] = useState<Camera>(() => frameStart(directory, place, onlyTraditional, size));
  const [day, setDay] = useState<number | null>(null);
  const [shownCount, setShownCount] = useState(PAGE);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [isShowingSources, setShowingSources] = useState(false);
  const shown = useShownChurches({ directory, place }, { camera, size, day, onlyTraditional, hasMap });
  const { now, isFar, timeZone, visits, silent } = shown;
  const move = (next: Camera) => {
    setCamera(next);
    setShownCount(PAGE);
  };
  const choose = (id: string) => {
    setChosenId(id);
    const ranks = [visits.map(({ church }) => church), silent].map((list) =>
      list.findIndex((church) => church.id === id),
    );
    setShownCount((count) => Math.max(count, ...ranks.map((rank) => rank + 1)));
  };
  // Les lieux de cette messe sont rares : la vue s'élargit jusqu'aux premiers, puis revient.
  const filter = (isOn: boolean) => {
    changeDiary((diary) => ({ ...diary, onlyTraditional: isOn }));
    move(frameStart(directory, place, isOn, size));
  };
  const sources = new Set(
    isFar ? COUNTED_SOURCES : [...visits.map(({ church }) => church), ...silent].map(({ source }) => source),
  );
  const more = () => setShownCount((count) => count + PAGE);
  const openSources = () => setShowingSources(true);
  const wider = zoomCamera(camera, WIDER);
  const canWiden =
    !hasMap && wider.reach > camera.reach && (onlyTraditional || !isFarView(directory, wider, size));
  return (
    <>
      <DayChoice timeZone={timeZone} now={now} day={day} onChoose={setDay} />
      {hasMap && (
        <ChurchMap
          {...{ library, directory, camera, place, chosenId, width }}
          {...shown}
          onMove={move}
          onChoose={choose}
          onOpenSources={openSources}
        />
      )}
      <MapSources
        visible={isShowingSources}
        hasMap={hasMap}
        sources={sources}
        timesDate={directory.timesDate}
        onClose={() => setShowingSources(false)}
      />
      <View style={hasMap && styles.switch}>
        <RowGroup>
          <SwitchRow label="Messe traditionnelle" value={onlyTraditional} onChange={filter} />
        </RowGroup>
      </View>
      {!hasMap && (
        <Reach
          reach={camera.reach}
          onWiden={canWiden ? () => move(wider) : null}
          onOpenSources={openSources}
        />
      )}
      {isFar ? (
        <FarNotice count={countInView(directory.points, camera, size)} isFiltered={day !== null} />
      ) : (
        <>
          <VisitList
            {...{ visits, chosenId, day, onlyTraditional, shownCount, hasMap }}
            isCounted={!hasMap || isCrowded({ ...shown, camera }, size)}
            timesDate={directory.timesDate}
            onMore={more}
          />
          <SilentList churches={silent} {...{ place, chosenId, shownCount }} onMore={more} />
        </>
      )}
    </>
  );
}

type ReachProps = {
  /** Distance cherchée, en km. */
  readonly reach: number;
  /** `null` : plus loin, il y aurait trop d'églises. */
  readonly onWiden: (() => void) | null;
  readonly onOpenSources: () => void;
};

/** Sans carte : jusqu'où la liste cherche, et de quoi l'élargir. */
function Reach({ reach, onWiden, onOpenSources }: ReachProps) {
  return (
    <View style={styles.reach}>
      <PageText
        isSoft
      >{`Églises à moins de ${writeDistance(reach)}, de la plus proche à la plus loin.`}</PageText>
      <View style={styles.reachLine}>
        {onWiden !== null && <PillButton label="Chercher plus loin" onPress={onWiden} />}
        <SourcesLink onPress={onOpenSources} />
      </View>
    </View>
  );
}

function FarNotice({ count, isFiltered }: { readonly count: number; readonly isFiltered: boolean }) {
  return (
    <>
      <SectionTitle>{`${countWords(count, 'église').replace(/(\d)(\d{3})\b/u, '$1\u202f$2')} sur cette carte`}</SectionTitle>
      <PageText isSoft>
        {`Touchez un rond pour voir ses églises et leurs horaires.${isFiltered ? ' De si loin, toutes sont comptées, sans tenir compte du jour.' : ''}`}
      </PageText>
    </>
  );
}

const styles = StyleSheet.create({
  switch: { paddingTop: SPACE[4] },
  reach: { gap: SPACE[2], paddingTop: SPACE[4] },
  reachLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: SPACE[4],
    rowGap: SPACE[2],
    paddingHorizontal: SPACE[5],
  },
});
