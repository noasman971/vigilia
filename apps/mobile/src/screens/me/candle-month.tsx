import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { formatLongDate } from '../../ui/liturgical-words';
import { DAY_LETTERS, listMonthWeeksOf } from './candle-days';

type CandleMonthProps = { readonly today: string; readonly litDays: ReadonlySet<string> };

/** Le mois en cours : un rond couleur de flamme pour chaque jour de prière, un cercle rouge pour aujourd'hui. */
export function CandleMonth({ today, litDays }: CandleMonthProps) {
  return (
    <View style={styles.month}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.week}>
        {DAY_LETTERS.map((letter, rank) => (
          <View key={rank} style={styles.cell}>
            <AppText type="tab" tone="inkSoft">
              {letter}
            </AppText>
          </View>
        ))}
      </View>
      {listMonthWeeksOf(today).map((week, index) => (
        <View key={index} style={styles.week}>
          {week.map((day, rank) => (
            <View key={rank} style={styles.cell}>
              {day !== null && <MonthDay day={day} isLit={litDays.has(day)} isToday={day === today} />}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

type MonthDayProps = { readonly day: string; readonly isLit: boolean; readonly isToday: boolean };

function MonthDay({ day, isLit, isToday }: MonthDayProps) {
  const { name, colors, shape } = useAppTheme();
  const side = Math.min(38 * shape.fontScale, shape.width / 8);
  const ring = isToday ? colors.rubric : isLit ? colors.contour : undefined;
  // La flamme est claire dans les trois thèmes : son encre est la plus sombre des deux.
  const inkOnFlame = name === 'light' ? colors.ink : colors.background;
  return (
    <View
      accessible
      accessibilityLabel={`${formatLongDate(day, false)}${isLit ? ', cierge allumé' : ''}`}
      style={[
        styles.day,
        { width: side, height: side },
        isLit && { backgroundColor: colors.whiteGlow },
        ring !== undefined && { borderColor: ring, borderWidth: isToday ? STROKE.medium : STROKE.hair },
      ]}
    >
      <AppText type="label" family={FONT.touch} style={isLit && { color: inkOnFlame }}>
        {String(Number(day.slice(8)))}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  month: { gap: SPACE[1], paddingBottom: SPACE[3] },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center' },
  day: { alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.round },
});
