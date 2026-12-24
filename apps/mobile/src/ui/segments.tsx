import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Touchable } from './touchable';

export type Choice<T> = { readonly value: T; readonly label: string };

export type SegmentsProps<T> = {
  /**
   * Nom du réglage, dit avant chaque choix : « Thème : Clair ». Le mot écrit à côté, s'il y en a un, se
   * cache au lecteur d'écran.
   */
  readonly label: string;
  readonly value: T;
  readonly choices: readonly Choice<T>[];
  readonly onChange: (value: T) => void;
  /** Vrai : petit texte, pour une feuille étroite. */
  readonly isCompact?: boolean;
};

/** Choix fermé, tous les choix visibles. Le choix en cours se voit au fond, à la graisse et au trait. */
export function Segments<T extends string | number>(props: SegmentsProps<T>) {
  const { label, value, choices, onChange, isCompact = false } = props;
  const { colors, shape } = useAppTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.group, shape.isVeryNarrow && styles.column, { borderColor: colors.contour }]}
    >
      {choices.map((choice) => {
        const isChosen = choice.value === value;
        return (
          <Touchable
            key={choice.value}
            accessibilityRole="radio"
            accessibilityLabel={`${label} : ${choice.label}`}
            accessibilityState={{ checked: isChosen }}
            onPress={() => onChange(choice.value)}
            style={[
              styles.choice,
              isCompact && styles.compact,
              { borderColor: colors.hairline },
              isChosen && { backgroundColor: colors.selected },
            ]}
          >
            <AppText
              type={isCompact ? 'small' : 'ui'}
              family={isChosen ? FONT.textSemiBold : FONT.textMedium}
              style={styles.label}
            >
              {choice.label}
            </AppText>
            {isChosen && <View style={[styles.mark, { backgroundColor: colors.ink }]} />}
          </Touchable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.medium,
  },
  column: { flexDirection: 'column', flexWrap: 'nowrap' },
  // Filets en haut et à gauche, décalés d'un trait : le cadre cache ceux du bord, même sur deux lignes.
  choice: {
    flexGrow: 1,
    paddingHorizontal: SPACE[2],
    borderTopWidth: STROKE.hair,
    borderLeftWidth: STROKE.hair,
    marginTop: -STROKE.hair,
    marginLeft: -STROKE.hair,
  },
  compact: { paddingHorizontal: SPACE[1] },
  label: { textAlign: 'center' },
  mark: { position: 'absolute', left: 0, right: 0, bottom: 0, height: STROKE.strong },
});
