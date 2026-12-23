import { StyleSheet, View } from 'react-native';
import { announce, HAS_LIVE_REGIONS } from '../accessibility/announce';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Icon } from './icon';
import { stepChoice } from './step-choice';
import { Touchable } from './touchable';

/** Largeur de « − » et « + » : plus que le minimum, on les touche plusieurs fois de suite. */
const STEP_WIDTH = 64;

export type StepperProps<T> = {
  /** Nom du réglage, dit avec la valeur : « Taille du texte : 20 pt ». */
  readonly label: string;
  readonly value: T;
  /** Valeurs permises, rangées de la plus petite à la plus grande. */
  readonly choices: readonly T[];
  readonly onChange: (value: T) => void;
  readonly formatValue: (value: T) => string;
  readonly lessLabel?: string;
  readonly moreLabel?: string;
};

/** Valeur entre « − » et « + ». Au bout de la liste, le bouton s'éteint et le lecteur d'écran le dit. */
export function Stepper<T extends string | number>({
  label,
  value,
  choices,
  onChange,
  formatValue,
  lessLabel = 'Plus petit',
  moreLabel = 'Plus grand',
}: StepperProps<T>) {
  const { colors } = useAppTheme();
  const describe = (shown: T) => `${label} : ${formatValue(shown)}`;
  const change = (next: T) => {
    onChange(next);
    // Dite d'ici, et pas à chaque changement de `value` : la feuille « Aa » et Réglages montrent la même valeur.
    if (!HAS_LIVE_REGIONS) announce(describe(next));
  };
  const step = (direction: -1 | 1, name: string) => {
    const next = stepChoice(choices, value, direction);
    return (
      <Touchable
        accessibilityLabel={name}
        disabled={next === null}
        onPress={() => next !== null && change(next)}
        style={styles.step}
      >
        <Icon name={direction < 0 ? 'minus' : 'plus'} color={next === null ? colors.contour : colors.ink} />
      </Touchable>
    );
  };
  return (
    <View style={[styles.group, { borderColor: colors.contour }]}>
      {step(-1, lessLabel)}
      <AppText
        type="ui"
        family={FONT.textSemiBold}
        numerals="lining"
        accessible
        accessibilityLabel={describe(value)}
        accessibilityLiveRegion="polite"
        style={styles.value}
      >
        {formatValue(value)}
      </AppText>
      {step(1, moreLabel)}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.medium,
  },
  step: { width: STEP_WIDTH, alignItems: 'center' },
  value: { flex: 1, textAlign: 'center' },
});
