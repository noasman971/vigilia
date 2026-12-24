import { ScrollView, StyleSheet, View } from 'react-native';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { MONTH_NAMES } from '../../ui/liturgical-words';
import { Touchable } from '../../ui/touchable';
import { CalendarHeader, type HeaderMove } from './calendar-header';
import {
  addMonths,
  formatMonth,
  formatMonthName,
  readMonthOf,
  readYearOf,
  selectMonthOfYear,
} from './calendar-months';
import { computeYearButtonWidth, YEAR_GAP } from './calendar-sizes';

type YearViewProps = {
  /** Mois gardé pendant qu'on parcourt les années : il en donne l'année. */
  readonly month: string;
  readonly today: string;
  readonly onOpenMonth: (month: string) => void;
  readonly onGoToMonth: (month: string) => void;
  readonly onGoToToday: () => void;
};

const MONTHS_IN_YEAR = 12;

/** « Année » : douze mois, chacun ouvre sa grille. */
export function YearView({ month, today, onOpenMonth, onGoToMonth, onGoToToday }: YearViewProps) {
  const { margins } = useAppTheme();
  const { settings } = useSettings();
  const year = readYearOf(month);
  const moveBy = (years: number): HeaderMove => {
    const target = addMonths(month, years * MONTHS_IN_YEAR);
    if (target === null) return null;
    return { name: String(readYearOf(target)), onPress: () => onGoToMonth(target) };
  };
  const threadSide = settings.hand === 'left' ? 'marginRight' : 'marginLeft';
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <CalendarHeader
        monthName={null}
        year={year}
        previous={moveBy(-1)}
        next={moveBy(1)}
        onGoToToday={onGoToToday}
      />
      <View style={[styles.months, { [threadSide]: margins.rail }]}>
        {MONTH_NAMES.map((name, index) => {
          const target = selectMonthOfYear(month, index + 1);
          return (
            <MonthButton
              key={name}
              month={target}
              isPresent={target === readMonthOf(today)}
              onPress={() => onOpenMonth(target)}
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

type MonthButtonProps = {
  readonly month: string;
  /** Mois où l'on est aujourd'hui. */
  readonly isPresent: boolean;
  readonly onPress: () => void;
};

function MonthButton({ month, isPresent, onPress }: MonthButtonProps) {
  const { colors, shape, margins } = useAppTheme();
  const width = computeYearButtonWidth(shape, margins.rail);
  return (
    <Touchable
      accessibilityLabel={isPresent ? `${formatMonth(month)}, mois présent` : formatMonth(month)}
      onPress={onPress}
      style={[styles.month, { width, backgroundColor: isPresent ? colors.selected : colors.block }]}
    >
      <AppText type="ui" family={isPresent ? FONT.textSemiBold : FONT.textMedium}>
        {formatMonthName(month)}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: SPACE[6] },
  months: { flexDirection: 'row', flexWrap: 'wrap', gap: YEAR_GAP },
  month: { minHeight: SPACE[18], padding: SPACE[3], borderRadius: RADIUS.small },
});
