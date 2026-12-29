import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ChurchDirectory } from '../../churches/church-directory';
import {
  chooseDay,
  countFilters,
  wantsHour,
  wantsTraditional,
  type ChurchFilter,
} from '../../churches/church-filter';
import { writeDistance } from '../../churches/church-geometry';
import type { Place } from '../../churches/church-types';
import { NO_COVER, zoomCamera, type Camera } from '../../churches/map-camera';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { PAGE_MARGIN, PageText, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { MapSources, SourcesLink } from './church-credits';
import { PAGE, SilentList, VisitList } from './church-list';
import { DayChoice } from './day-choice';
import { FilterBar } from './filter-bar';
import { FilterSheet } from './filter-sheet';
import { writeShownCount } from './filter-words';
import { frameStart, isFarView } from './map-visits';
import { useChurchFilter } from './use-church-filter';
import { useChurchesWithin } from './use-shown-churches';

/** « Chercher plus loin » double la distance. */
const WIDER = 2;

function describeListEmptiness({ day, isNow }: ChurchFilter, isRare: boolean): string {
  const reason = isRare
    ? 'Seules les églises connues pour la messe traditionnelle sont montrées.'
    : isNow
      ? 'Aucune confession connue en ce moment.'
      : day === null
        ? 'Aucune heure de confession connue ici.'
        : 'Aucune heure de confession connue ce jour-là.';
  return `${reason} Cherchez plus loin${day === null ? '' : ' ou choisissez un autre jour'}.`;
}

type ChurchesInListProps = { readonly directory: ChurchDirectory; readonly place: Place };

/** Les églises d'autour dans une liste : la bibliothèque n'a pas le fond de carte de ce lieu. */
export function ChurchesInList({ directory, place }: ChurchesInListProps) {
  const { shape } = useAppTheme();
  const choice = useChurchFilter();
  const { filter } = choice;
  const width = shape.width - 2 * PAGE_MARGIN;
  // Un carré : la liste cherche aussi loin de chaque côté.
  const size = useMemo(() => ({ width, height: width }), [width]);
  const frame = (wanted: ChurchFilter) => frameStart(directory, place, wanted, size, NO_COVER);
  const [camera, setCamera] = useState<Camera>(() => frame(filter));
  const [shownCount, setShownCount] = useState(PAGE);
  const [isFiltering, setFiltering] = useState(false);
  const [isShowingSources, setShowingSources] = useState(false);
  const { now, list, timeZone, today } = useChurchesWithin({ directory, place, filter, camera, size });
  const { visits, silent, count } = list;
  const move = (next: Camera) => {
    setCamera(next);
    setShownCount(PAGE);
  };
  // Les lieux de cette messe sont rares : la liste s'élargit jusqu'aux premiers, puis revient.
  const setTraditional = (isOn: boolean) => {
    choice.setTraditional(isOn);
    move(frame({ ...filter, onlyTraditional: isOn, community: null }));
  };
  const isRare = wantsTraditional(filter);
  const wider = zoomCamera(camera, WIDER);
  const canWiden = wider.reach > camera.reach && (isRare || !isFarView(directory, wider, size));
  const sources = new Set([...visits.map(({ church }) => church), ...silent].map(({ source }) => source));
  const more = () => setShownCount((shown) => shown + PAGE);
  const clear = () => {
    choice.clear();
    if (isRare) move(frame({ ...filter, onlyTraditional: false, community: null }));
  };
  const title = `${writeShownCount(visits.length)}${isRare && !wantsHour(filter) ? ' de la messe traditionnelle, avec une heure connue' : ' avec une heure connue'}`;
  return (
    <>
      <DayChoice
        {...{ timeZone, now }}
        day={filter.day}
        onChoose={(day) => choice.change(chooseDay(filter, day))}
      />
      <FilterBar
        {...{ filter, today }}
        hasDay={false}
        onChange={choice.change}
        onTraditional={setTraditional}
        onOpen={() => setFiltering(true)}
      />
      <View style={styles.reach}>
        <PageText
          isSoft
        >{`Églises à moins de ${writeDistance(camera.reach)}, de la plus proche à la plus loin.`}</PageText>
        <View style={styles.reachLine}>
          {canWiden && <PillButton label="Chercher plus loin" onPress={() => move(wider)} />}
          {countFilters(filter) > 0 && <PillButton label="Tout effacer" onPress={clear} />}
          <SourcesLink onPress={() => setShowingSources(true)} />
        </View>
      </View>
      <SectionTitle>{title}</SectionTitle>
      {visits.length === 0 && <PageText isSoft>{describeListEmptiness(filter, isRare)}</PageText>}
      <VisitList {...{ visits, shownCount }} timesDate={directory.timesDate} onMore={more} />
      <SilentList churches={silent} {...{ place, shownCount }} onMore={more} />
      <FilterSheet
        visible={isFiltering}
        {...{ filter, count, timeZone, now }}
        onChange={choice.change}
        onTraditional={setTraditional}
        onClear={clear}
        onClose={() => setFiltering(false)}
      />
      <MapSources
        visible={isShowingSources}
        hasMap={false}
        sources={sources}
        timesDate={directory.timesDate}
        onClose={() => setShowingSources(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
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
