import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { describeTiming } from '../light/motion';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE } from '../theme/tokens';
import { AppText } from './app-text';
import { Touchable } from './touchable';

/** Glissière et bouton de l'interrupteur, en dp. */
const TRACK = { width: 50, height: 30 } as const;
const KNOB = { size: 24, inset: 3, travel: 20 } as const;

export type SwitchRowProps = {
  readonly label: string;
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
  /** État dit par le lecteur d'écran : « Montrées », « Masquées ». */
  readonly onText?: string;
  readonly offText?: string;
};

/** Glissière seule : à poser dans une touche, qui dit l'état au lecteur d'écran. */
export function SwitchTrack({ value }: { readonly value: boolean }) {
  const { colors, duration } = useAppTheme();
  const timing = describeTiming(duration.medium);
  const knobMove = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(value ? KNOB.travel : 0, timing) }],
  }));
  return (
    <View style={[styles.track, { backgroundColor: value ? colors.rubric : colors.contour }]}>
      <Animated.View style={[styles.knob, { backgroundColor: colors.background }, knobMove]} />
    </View>
  );
}

/** Réglage à deux états. La ligne entière se touche ; la place du bouton dit l'état, comme sa couleur. */
export function SwitchRow({ label, value, onChange, onText = 'Oui', offText = 'Non' }: SwitchRowProps) {
  const stateText = value ? onText : offText;
  return (
    <Touchable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      accessibilityValue={{ text: stateText }}
      onPress={() => onChange(!value)}
      style={styles.row}
    >
      <AppText type="label" style={styles.label}>
        {label}
      </AppText>
      <SwitchTrack value={value} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    minHeight: 58,
    paddingVertical: SPACE[2],
  },
  label: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  track: { ...TRACK, justifyContent: 'center', borderRadius: RADIUS.round },
  knob: { width: KNOB.size, height: KNOB.size, marginLeft: KNOB.inset, borderRadius: RADIUS.round },
});
