import { StyleSheet, View } from 'react-native';
import { addDays, readLocalTime, readWeekday } from '../../churches/church-times';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { formatLongDate } from '../../ui/liturgical-words';
import { PAGE_MARGIN } from '../../ui/page';
import { Touchable } from '../../ui/touchable';
import { countDayColumns } from './day-columns';

type DayChoiceProps = {
  /** Fuseau du lieu qu'on regarde. */
  readonly timeZone: string;
  readonly now: Date;
  /** Jours à attendre ; `null` : tous les jours. */
  readonly day: number | null;
  readonly onChoose: (day: number | null) => void;
};

const WEEKDAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'] as const;
const CHOICES = [null, 0, 1, 2, 3, 4, 5, 6] as const;

/** Tous les jours, ou l'un des sept qui viennent, à la date du lieu qu'on regarde. */
export function DayChoice({ timeZone, now, day, onChoose }: DayChoiceProps) {
  const { colors, shape } = useAppTheme();
  const columns = countDayColumns(shape.width - 2 * PAGE_MARGIN, shape.fontScale);
  const today = readLocalTime(timeZone, now).date;
  return (
    <View accessibilityRole="radiogroup" style={styles.days}>
      {CHOICES.map((choice) => {
        const isChosen = choice === day;
        const ink = isChosen ? colors.background : colors.ink;
        const date = addDays(today, choice ?? 0);
        return (
          <Touchable
            key={choice ?? 'all'}
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen }}
            accessibilityLabel={choice === null ? 'Tous les jours' : formatLongDate(date, false)}
            onPress={() => onChoose(choice)}
            style={[
              styles.day,
              // Un peu moins que sa part : l'écart entre les cases prend le reste.
              { flexBasis: `${Math.floor(88 / columns)}%` },
              isChosen && { backgroundColor: colors.ink },
            ]}
          >
            {choice !== null && (
              <AppText type="tab" family={FONT.touch} style={[styles.words, { color: ink }]}>
                {choice === 0 ? 'Auj.' : WEEKDAYS[readWeekday(date)]}
              </AppText>
            )}
            <AppText type="label" style={[styles.words, { color: ink }]}>
              {choice === null ? 'Tous' : String(Number(date.slice(8)))}
            </AppText>
          </Touchable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: SPACE[1],
    paddingHorizontal: PAGE_MARGIN,
    paddingBottom: SPACE[3],
  },
  day: { flexGrow: 1, flexShrink: 1, minWidth: TARGET.minimum, minHeight: 50, borderRadius: 14 },
  words: { textAlign: 'center' },
});
