import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE } from '../theme/tokens';
import { FONT, type FontFamily } from '../theme/typography';
import { AppText } from './app-text';
import { Touchable } from './touchable';

export type Choice<T> = {
  readonly value: T;
  readonly label: string;
  /** Police du mot, s'il doit se montrer dans la sienne, et son corps. */
  readonly look?: { readonly family: FontFamily; readonly size: number };
};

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

/** Corps des mots de la maquette. */
const SIZE = 13.5;

/** Choix fermé, tous les choix visibles, dans une pastille. Le choix en cours est plein, et dit au lecteur d'écran. */
export function Segments<T extends string | number>(props: SegmentsProps<T>) {
  const { label, value, choices, onChange, isCompact = false } = props;
  const { colors, shape } = useAppTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.group, shape.isVeryNarrow && styles.column, { backgroundColor: colors.block }]}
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
            style={[styles.choice, isCompact && styles.compact, isChosen && { backgroundColor: colors.ink }]}
          >
            <AppText
              type="label"
              family={choice.look?.family ?? (isChosen ? FONT.touchStrong : FONT.touch)}
              style={[
                styles.label,
                { fontSize: (choice.look?.size ?? SIZE) * shape.fontScale },
                { color: isChosen ? colors.background : colors.inkSoft },
              ]}
            >
              {choice.label}
            </AppText>
          </Touchable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', flexWrap: 'wrap', padding: 3, borderRadius: RADIUS.large },
  column: { flexDirection: 'column', flexWrap: 'nowrap' },
  choice: { flexGrow: 1, paddingHorizontal: SPACE[2], borderRadius: RADIUS.round },
  compact: { paddingHorizontal: SPACE[1] },
  label: { textAlign: 'center' },
});
