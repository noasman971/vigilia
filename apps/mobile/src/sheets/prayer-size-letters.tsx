import { StyleSheet, View } from 'react-native';
import type { AppSettings } from '../preferences/settings';
import { useSettingControls } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { Touchable } from '../ui/touchable';
import { findNearestSize, LETTER_SIZES } from './setting-choices';

/** Corps du « A » de chaque taille, en dp à 100 %. */
const LETTERS: Readonly<Record<(typeof LETTER_SIZES)[number]['value'], number>> = {
  18: 15,
  20: 19,
  25: 23,
  28: 27,
};
const LEADING = 1.25;

/**
 * Taille du texte prié : quatre « A », du plus petit au plus grand. Une taille réglée ailleurs reste tant qu'on n'en
 * touche aucun ; le plus proche est alors allumé.
 */
export function PrayerSizeLetters() {
  const { settings, updateSettings } = useSettingControls();
  const { colors, shape } = useAppTheme();
  const nearest = findNearestSize(settings.prayerSize);
  const choose = (prayerSize: AppSettings['prayerSize']) => updateSettings({ prayerSize });
  return (
    <View accessibilityRole="radiogroup" style={[styles.group, { backgroundColor: colors.block }]}>
      {LETTER_SIZES.map(({ value, label }) => {
        const isChosen = value === nearest;
        const fontSize = LETTERS[value] * shape.fontScale;
        return (
          <Touchable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={`Taille du texte : ${label}`}
            accessibilityState={{ checked: isChosen }}
            onPress={() => choose(value)}
            style={[styles.choice, isChosen && { backgroundColor: colors.ink }]}
          >
            <AppText
              type="label"
              family={isChosen ? FONT.touchStrong : FONT.touch}
              style={[
                styles.letter,
                { fontSize, lineHeight: fontSize * LEADING },
                { color: isChosen ? colors.background : colors.inkSoft },
              ]}
            >
              A
            </AppText>
          </Touchable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', padding: 3, borderRadius: RADIUS.large },
  choice: { flexGrow: 1, flexShrink: 1, flexBasis: 0, borderRadius: RADIUS.round },
  letter: { textAlign: 'center' },
});
