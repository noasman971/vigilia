import { StyleSheet, View } from 'react-native';
import { describeDayLines } from '../../liturgy/day-line';
import type { DayView } from '../../liturgy/day-view';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { ColorDot } from '../../ui/color-dot';

const DOT = 12;

/** Couleurs et classe d'un jour, chacune après sa pastille. */
export function DayLines({ day }: { readonly day: DayView }) {
  return describeDayLines(day).map(({ color, allowedColor, written, spoken }) => (
    <View key={written} style={styles.line}>
      <ColorDot color={color} allowed={allowedColor} size={DOT} />
      <AppText
        type="small"
        family={FONT.text}
        tone="inkSoft"
        numerals="lining"
        accessibilityLabel={spoken}
        style={styles.words}
      >
        {written}
      </AppText>
    </View>
  ));
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
  words: { flexGrow: 1, flexShrink: 1 },
});
