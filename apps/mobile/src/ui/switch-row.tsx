import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { describeTiming } from '../light/motion';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Touchable } from './touchable';

/** Glissière et bouton de l'interrupteur, en dp. */
const TRACK = { width: 48, height: 28 } as const;
const KNOB = { size: 17, inset: 4, travel: 20 } as const;

export type SwitchRowProps = {
  readonly label: string;
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
  /** État écrit en toutes lettres : « Montrées », « Masquées ». */
  readonly onText?: string;
  readonly offText?: string;
};

/** Réglage à deux états. La ligne entière se touche ; l'état se lit, il ne se devine pas à la couleur. */
export function SwitchRow({ label, value, onChange, onText = 'Oui', offText = 'Non' }: SwitchRowProps) {
  const { colors, duration } = useAppTheme();
  const stateText = value ? onText : offText;
  const timing = describeTiming(duration.medium);
  const knobMove = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(value ? KNOB.travel : 0, timing) }],
  }));
  const knobColors = value
    ? { backgroundColor: colors.ink, borderColor: colors.ink }
    : { borderColor: colors.contour };
  return (
    <Touchable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      accessibilityValue={{ text: stateText }}
      onPress={() => onChange(!value)}
      style={styles.row}
    >
      <AppText type="ui" style={styles.label}>
        {label}
      </AppText>
      <View style={styles.state}>
        <AppText type="ui" family={FONT.textSemiBold} style={styles.stateText}>
          {stateText}
        </AppText>
        <View
          style={[
            styles.track,
            { borderColor: colors.contour },
            value && { backgroundColor: colors.selected },
          ]}
        >
          <Animated.View style={[styles.knob, knobColors, knobMove]} />
        </View>
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // Sans lui, la ligne se range en haut de sa hauteur minimale.
    alignContent: 'center',
    alignItems: 'center',
    justifyContent: 'flex-start',
    columnGap: SPACE[3],
    rowGap: SPACE[1],
  },
  label: { flexGrow: 1, flexShrink: 1 },
  stateText: { flexShrink: 1 },
  // L'état et l'interrupteur vont à la ligne ensemble, jamais l'un sans l'autre.
  state: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: SPACE[3],
    marginLeft: 'auto',
  },
  track: {
    ...TRACK,
    justifyContent: 'center',
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.round,
  },
  knob: {
    width: KNOB.size,
    height: KNOB.size,
    marginLeft: KNOB.inset,
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.round,
  },
});
