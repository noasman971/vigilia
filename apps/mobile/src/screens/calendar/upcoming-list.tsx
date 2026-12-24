import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  FlatList,
  StyleSheet,
  View,
  type FlatListInstance,
  type HostInstance,
  type ListViewToken,
} from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import {
  countFirstMonths,
  listUpcomingRows,
  readRowMonth,
  type CalendarDay,
  type UpcomingRow,
} from './calendar-days';
import { useThreadSides, useThreadX } from './calendar-sides';
import { DayRow } from './day-row';
import { MonthHeader } from './month-header';
import { useCalendarMonths } from './use-calendar-days';

/** Aujourd'hui s'ouvre à cette part de la hauteur : on voit encore la veille (maquette C). */
const TODAY_PLACE = 0.16;
/** Lignes montées d'un coup, sous aujourd'hui ou sous le titre du mois. */
const ROWS_BELOW = 12;
/** Le mois suivant se calcule quand il reste cette part d'écran à parcourir. */
const LOAD_AHEAD = 2;
const LINE_OPACITY = 0.6;
const VIEWABILITY = { itemVisiblePercentThreshold: 50 } as const;

type UpcomingListProps = {
  /** Premier mois de la liste. */
  readonly start: string;
  readonly today: string;
  /** Vrai : la liste s'ouvre sur aujourd'hui. */
  readonly isOnToday: boolean;
  /** Vrai après une commande : le lecteur d'écran repart de ce que la liste montre. */
  readonly takesFocus: boolean;
  /** Phrase sous le premier titre. */
  readonly notice: string | null;
  readonly onSelectDay: (day: CalendarDay) => void;
  readonly onGoToMonth: (month: string) => void;
  readonly onGoToToday: () => void;
  /** Mois en haut de la vue. Fonction stable : la liste n'accepte pas d'en changer. */
  readonly onSeeMonth: (month: string) => void;
};

/** « À venir » : les jours suspendus au fil, sans fin. Une clé nouvelle la fait repartir d'un autre mois. */
export function UpcomingList(props: UpcomingListProps) {
  const { start, today, isOnToday, takesFocus, notice, onSeeMonth } = props;
  const { months, isReady, hasNext, loadNext } = useCalendarMonths(
    start,
    isOnToday ? countFirstMonths(today) : 1,
  );
  const rows = listUpcomingRows(start, months);
  // Où la liste s'ouvre : aujourd'hui, ou le titre du premier mois.
  const arrivalIndex = isOnToday ? rows.findIndex(({ key }) => key === today) : 0;
  const { listRef, isPlaced, place, placeRoughly } = usePlacement(arrivalIndex);
  const focusRef = useFocusOnArrival(takesFocus && isPlaced);
  const seeRows = useCallback(
    ({ viewableItems }: { readonly viewableItems: readonly ListViewToken[] }) => {
      const first = viewableItems[0]?.item as UpcomingRow | undefined;
      if (first !== undefined) onSeeMonth(readRowMonth(first));
    },
    [onSeeMonth],
  );

  const renderRow = (row: UpcomingRow, index: number) => {
    const isArrival = index === arrivalIndex;
    const rowRef = isArrival ? focusRef : undefined;
    if (row.kind === 'day') {
      return (
        <DayRow
          day={row.day}
          today={today}
          onSelect={props.onSelectDay}
          rowRef={rowRef}
          onLayout={isArrival ? place : undefined}
        />
      );
    }
    return (
      <MonthHeader
        month={row.month}
        notice={index === 0 ? notice : null}
        titleRef={rowRef}
        onGoToMonth={props.onGoToMonth}
        onGoToToday={props.onGoToToday}
      />
    );
  };

  return (
    <View style={styles.page}>
      <ThreadLine />
      {(isReady || !isOnToday) && (
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item, index }) => renderRow(item, index)}
          initialNumToRender={arrivalIndex + ROWS_BELOW}
          onScrollToIndexFailed={placeRoughly}
          onEndReached={loadNext}
          onEndReachedThreshold={LOAD_AHEAD}
          ListFooterComponent={hasNext && months.length > 0 ? <LoadingLine /> : undefined}
          onViewableItemsChanged={seeRows}
          viewabilityConfig={VIEWABILITY}
          contentContainerStyle={styles.content}
          style={!isPlaced && styles.unplaced}
        />
      )}
    </View>
  );
}

/**
 * Met aujourd'hui à sa place avant de montrer la liste. Les lignes n'ont pas toutes la même hauteur : la
 * liste monte donc tout ce qui précède, puis défile d'un coup, une seule fois.
 *
 * `place` attend la mise en page de la ligne elle-même. Celle du contenu entier (`onContentSizeChange`) est
 * annoncée avant celle des lignes : la liste ne saurait pas encore où elles sont.
 */
function usePlacement(arrivalIndex: number) {
  const { shape } = useAppTheme();
  const listRef = useRef<FlatListInstance>(null);
  const [hasMoved, setMoved] = useState(false);
  const isPlaced = hasMoved || arrivalIndex < 1;
  const viewOffset = shape.height * TODAY_PLACE;
  const place = () => {
    if (isPlaced) return;
    listRef.current?.scrollToIndex({ index: arrivalIndex, viewOffset, animated: false });
    setMoved(true);
  };
  // La ligne n'est pas encore mesurée : une place approchée vaut mieux que le début du mois.
  const placeRoughly = ({ averageItemLength }: { readonly averageItemLength: number }) =>
    listRef.current?.scrollToOffset({
      offset: averageItemLength * arrivalIndex - viewOffset,
      animated: false,
    });
  return { listRef, isPlaced, place, placeRoughly };
}

/** Après une commande, le lecteur d'écran se pose sur le mois ou le jour où elle mène. */
function useFocusOnArrival(isArrived: boolean) {
  const ref = useRef<HostInstance>(null);
  useEffect(() => {
    if (isArrived && ref.current !== null) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
  }, [isArrived]);
  return ref;
}

/** Le fil, du haut au bas de la page. Il ne défile pas : une ligne droite est la même partout. */
function ThreadLine() {
  const { colors } = useAppTheme();
  const left = useThreadX() - STROKE.hair / 2;
  return <View pointerEvents="none" style={[styles.line, { left, backgroundColor: colors.contour }]} />;
}

function LoadingLine() {
  const { margins } = useAppTheme();
  const sides = useThreadSides(margins.rail + SPACE[3], margins.margin);
  return (
    <View style={[styles.loading, sides]}>
      <AppText type="small" tone="inkSoft">
        Calcul des jours suivants…
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  line: { position: 'absolute', top: 0, bottom: 0, width: STROKE.hair, opacity: LINE_OPACITY },
  content: { paddingBottom: SPACE[6] },
  loading: { paddingVertical: SPACE[4] },
  // Présente mais invisible, le temps d'une mise en page : elle doit se mesurer.
  unplaced: { opacity: 0 },
});
