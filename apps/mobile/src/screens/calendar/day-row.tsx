import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { memo, type Ref } from 'react';
import { StyleSheet, View, type HostInstance, type ViewStyle } from 'react-native';
import { LampHalo } from '../../light/lamp-halo';
import type { DayView } from '../../liturgy/day-view';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useBlockShape } from '../../ui/block';
import { ColorDot } from '../../ui/color-dot';
import { WEEKDAY_NAMES } from '../../ui/liturgical-words';
import { Touchable } from '../../ui/touchable';
import type { CalendarDay } from './calendar-days';
import { useThreadX } from './calendar-sides';
import { computeRowSizes } from './calendar-sizes';
import { DayTitle } from './day-title';
import {
  describeColorAndClass,
  describeDayForReader,
  describeMassColors,
  describeMassCount,
  describePeriodStart,
  describeUntitledMemories,
  FAILED_DAY_TEXT,
  isProminentDay,
} from './day-words';

/** Pastille sur le fil : toujours la même, le fil n'a pas plus de place quand le texte grandit. */
const DOT_SIZE = 15;
const TODAY_HALO_RADIUS = 46;
/** Lettres du nom du jour, avant le point : « mer. ». */
const WEEKDAY_LETTERS = 3;

type DayRowProps = {
  readonly day: CalendarDay;
  /** Date d'aujourd'hui. */
  readonly today: string;
  readonly onSelect: (day: CalendarDay) => void;
  readonly rowRef?: Ref<HostInstance>;
  /** La ligne et celles d'avant sont mesurées. */
  readonly onLayout?: () => void;
};

/** Un jour de la liste, suspendu au fil. Aujourd'hui est sous la lampe ; un grand jour a son bloc. */
export const DayRow = memo(function DayRow(props: DayRowProps) {
  const { day, today, onSelect, rowRef, onLayout } = props;
  const { shape, margins } = useAppTheme();
  const threadX = useThreadX();
  const isToday = day.date === today;
  const plate = useRowPlate(day.view, isToday);
  const color = day.view?.color ?? null;
  const { dotTop } = computeRowSizes(shape);
  const dotCenter = dotTop + DOT_SIZE / 2;
  return (
    <View onLayout={onLayout}>
      {isToday && color !== null && (
        <View style={[styles.point, { left: threadX, top: dotCenter }]}>
          <LampHalo color={color.color} radius={TODAY_HALO_RADIUS} base="background" />
        </View>
      )}
      <Touchable
        ref={rowRef}
        accessibilityLabel={describeDayForReader(day, today)}
        // Le fil et sa pastille se touchent aussi : ils sont dans la marge, hors du bouton.
        hitSlop={{ left: margins.rail, right: margins.rail }}
        onPress={() => onSelect(day)}
        style={[styles.row, plate]}
      >
        {isToday && color !== null && <HaloOnPlate color={color.color} center={dotCenter} />}
        <DayNumber date={day.date} view={day.view} />
        <View style={styles.words}>
          {isToday && (
            <AppText type="small" family={FONT.textSemiBold}>
              Aujourd’hui
            </AppText>
          )}
          {day.view === null ? <AppText type="ui">{FAILED_DAY_TEXT}</AppText> : <DaySummary day={day.view} />}
        </View>
      </Touchable>
      {color !== null && (
        <View style={[styles.dot, { left: threadX - DOT_SIZE / 2, top: dotTop }]} pointerEvents="none">
          <ColorDot color={color.color} allowed={color.allowedColor} size={DOT_SIZE} />
        </View>
      )}
    </View>
  );
});

/** Place de la ligne à côté du fil, et son fond : aujourd'hui éclairé, un grand jour posé sur un bloc. */
function useRowPlate(view: DayView | null, isToday: boolean): ViewStyle {
  const { shape, margins } = useAppTheme();
  const plate = useBlockShape(isToday ? 'blockLit' : 'block');
  const hasPlate = isToday || (view !== null && isProminentDay(view));
  return {
    ...plate,
    ...(hasPlate ? {} : { backgroundColor: 'transparent' }),
    paddingLeft: SPACE[3],
    paddingRight: margins.margin,
    flexDirection: shape.isVeryNarrow ? 'column' : 'row',
  };
}

type HaloOnPlateProps = { readonly color: LiturgicalColor; readonly center: number };

/** Le halo passe du mur au bloc éclairé : sa couleur est fondue avec chacun des deux fonds. */
function HaloOnPlate({ color, center }: HaloOnPlateProps) {
  const { margins } = useAppTheme();
  const { settings } = useSettings();
  const threadX = useThreadX();
  // Le bloc commence au bord de l'écran en main gauche, après la marge du fil en main droite.
  const left = settings.hand === 'left' ? threadX : threadX - margins.rail;
  return (
    <View style={[styles.point, { left, top: center - STROKE.hair }]}>
      <LampHalo color={color} radius={TODAY_HALO_RADIUS} base="blockLit" />
    </View>
  );
}

/** « 23 », et « mer. » dessous ; à côté quand il n'y a qu'une colonne. */
function DayNumber({ date, view }: { readonly date: string; readonly view: DayView | null }) {
  const { shape } = useAppTheme();
  const { numberSize, numberColumn } = computeRowSizes(shape);
  return (
    <View style={shape.isVeryNarrow ? styles.numberInLine : { width: numberColumn }}>
      <AppText
        type="block"
        family={FONT.titleMedium}
        numerals="lining"
        style={{ fontSize: numberSize, lineHeight: numberSize }}
      >
        {String(Number(date.slice(8)))}
      </AppText>
      {view !== null && (
        <AppText type="small" tone="inkSoft">
          {`${WEEKDAY_NAMES[view.dayOfWeek].slice(0, WEEKDAY_LETTERS)}.`}
        </AppText>
      )}
    </View>
  );
}

function DaySummary({ day }: { readonly day: DayView }) {
  const facts = [describeColorAndClass(day).written, describeMassCount(day)];
  const periodStart = describePeriodStart(day);
  const notes = [
    facts.filter((fact) => fact !== null && fact !== '').join(' · '),
    describeMassColors(day),
    ...day.commemorationTitles.map((title) => `Mémoire : ${title}`),
    describeUntitledMemories(day),
  ].filter((note) => note !== null && note !== '');
  return (
    <>
      {periodStart !== null && (
        <AppText type="small" family={FONT.textSemiBold}>
          {periodStart}
        </AppText>
      )}
      <DayTitle title={day.title} type={isProminentDay(day) ? 'block' : 'ui'} />
      {notes.map((note) => (
        <AppText key={note} type="small" tone="inkSoft">
          {note}
        </AppText>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  point: { position: 'absolute', width: 0, height: 0 },
  dot: { position: 'absolute' },
  row: {
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    columnGap: SPACE[2],
    minHeight: SPACE[16],
    marginVertical: STROKE.hair,
    paddingVertical: SPACE[3],
    overflow: 'hidden',
  },
  numberInLine: { flexDirection: 'row', alignItems: 'baseline', columnGap: SPACE[2] },
  words: { flexGrow: 1, flexShrink: 1, rowGap: SPACE[1] / 2 },
});
