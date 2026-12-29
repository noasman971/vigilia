import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { WEEKDAY_NAMES } from '../../ui/liturgical-words';
import { listMonthWeeks } from './calendar-months';
import { useThreadSides } from './calendar-sides';
import { DayCell } from './day-cell';
import { useCalendarMonths } from './use-calendar-days';

const WEEKDAY_LETTERS = 3;
/** La semaine de la grille part du lundi. */
const WEEKDAYS_FROM_MONDAY = [...WEEKDAY_NAMES.slice(1), WEEKDAY_NAMES[0]];

type MonthGridProps = {
  readonly month: string;
  readonly today: string;
  readonly chosenDate: string;
  readonly onChooseDay: (date: string) => void;
};

/** Grille d'un mois. Les numéros paraissent tout de suite, les couleurs dès que les jours sont calculés. */
export function MonthGrid({ month, today, chosenDate, onChooseDay }: MonthGridProps) {
  const { shape, margins } = useAppTheme();
  const { months } = useCalendarMonths(month, 1);
  const days = new Map(months[0]?.days.map((day) => [day.date, day]));
  const tabletSides = useThreadSides(margins.rail, SPACE[8]);
  const gap = { gap: shape.isTablet ? SPACE[1] : 0 };
  return (
    <View style={[shape.isTablet ? tabletSides : styles.phone, gap]}>
      <WeekdayNames gap={gap.gap} />
      {listMonthWeeks(month).map((week, index) => (
        <View key={index} style={[styles.week, gap]}>
          {week.map((date, position) =>
            date === null ? (
              <View key={position} style={styles.blank} />
            ) : (
              <DayCell
                key={position}
                date={date}
                day={days.get(date) ?? null}
                today={today}
                isChosen={date === chosenDate}
                onChoose={() => onChooseDay(date)}
              />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

/** « lun », « mar »… : cachés au lecteur d'écran, chaque case dit son jour en entier. */
function WeekdayNames({ gap }: { readonly gap: number }) {
  return (
    <View
      style={[styles.week, styles.weekdays, { gap }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {WEEKDAYS_FROM_MONDAY.map((name) => (
        <AppText key={name} type="small" tone="inkSoft" numberOfLines={1} style={styles.weekday}>
          {name.slice(0, WEEKDAY_LETTERS)}
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  phone: { paddingHorizontal: SPACE[1] },
  week: { flexDirection: 'row' },
  weekdays: { paddingBottom: SPACE[1] },
  weekday: { flex: 1, textAlign: 'center' },
  blank: { flex: 1 },
});
