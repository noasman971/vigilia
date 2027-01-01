import { StyleSheet, View } from 'react-native';
import { useSettingControls } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { COLORS, RADIUS, SPACE, STROKE, THEME_NAMES, type ThemeName } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { Touchable } from '../ui/touchable';
import { CHOICES } from './setting-choices';

/** Corps de « Aa » dans une carte, et hauteur de la carte, en dp à 100 %. */
const SAMPLE = { size: 25, leading: 1.15, height: 48 } as const;

/** Lumière de la page : une carte par thème, peinte à ses couleurs. Sous « Système », celle du moment est cerclée. */
export function LightCards() {
  const { updateSettings } = useSettingControls();
  const { name } = useAppTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.cards}>
      {THEME_NAMES.map((theme) => (
        <LightCard
          key={theme}
          theme={theme}
          isChosen={theme === name}
          onPress={() => updateSettings({ theme })}
        />
      ))}
    </View>
  );
}

type LightCardProps = {
  readonly theme: ThemeName;
  readonly isChosen: boolean;
  readonly onPress: () => void;
};

function LightCard({ theme, isChosen, onPress }: LightCardProps) {
  const { colors, shape } = useAppTheme();
  const label = CHOICES.theme.find(({ value }) => value === theme)?.label ?? theme;
  const { background, ink, hairline } = COLORS[theme];
  const fontSize = SAMPLE.size * shape.fontScale;
  return (
    <Touchable
      accessibilityRole="radio"
      accessibilityLabel={`Thème : ${label}`}
      accessibilityState={{ checked: isChosen }}
      onPress={onPress}
      style={styles.card}
    >
      <View style={[styles.ring, { borderColor: isChosen ? colors.rubric : colors.background }]}>
        <View style={[styles.sample, { backgroundColor: background, borderColor: hairline }]}>
          <AppText
            type="ui"
            family={FONT.capital}
            style={[styles.centered, { fontSize, lineHeight: fontSize * SAMPLE.leading, color: ink }]}
          >
            Aa
          </AppText>
        </View>
      </View>
      <AppText type="label" family={isChosen ? FONT.touchStrong : FONT.touch} style={styles.centered}>
        {label}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', gap: SPACE[2] },
  card: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: SPACE[1], borderRadius: RADIUS.card },
  ring: { padding: STROKE.medium, borderWidth: STROKE.medium, borderRadius: RADIUS.card },
  sample: {
    minHeight: SAMPLE.height,
    justifyContent: 'center',
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.card - 2 * STROKE.medium,
  },
  centered: { textAlign: 'center' },
});
