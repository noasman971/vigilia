import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Icon } from './icon';
import { Touchable } from './touchable';

const BOX_SIZE = 24;

type CheckLineProps = {
  readonly label: string;
  readonly text?: string;
  readonly isChecked: boolean;
  readonly onPress: () => void;
  /** Vrai : l'explication passe au-dessus des mots. */
  readonly isTextFirst?: boolean;
  /** Après les mots : un bouton. */
  readonly after?: ReactNode;
};

/** Case à cocher et ses mots, à la taille d'une lecture. */
export function CheckLine({ label, text, isChecked, onPress, isTextFirst = false, after }: CheckLineProps) {
  const { colors } = useAppTheme();
  const detail = text !== undefined && (
    <AppText type="small" family={FONT.text} tone="inkSoft">
      {text}
    </AppText>
  );
  return (
    <View style={styles.line}>
      <Touchable
        accessibilityRole="checkbox"
        accessibilityLabel={text === undefined ? label : `${label} ${text}`}
        accessibilityState={{ checked: isChecked }}
        onPress={onPress}
        style={styles.touch}
      >
        <View
          style={[
            styles.box,
            { borderColor: isChecked ? colors.rubric : colors.contour },
            isChecked && { backgroundColor: colors.rubric },
          ]}
        >
          {isChecked && <Icon name="check" size={BOX_SIZE - SPACE[1]} color={colors.background} />}
        </View>
        <View style={styles.words}>
          {isTextFirst && detail}
          <AppText type="ui" family={FONT.text}>
            {label}
          </AppText>
          {!isTextFirst && detail}
        </View>
      </Touchable>
      {after}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  touch: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    paddingVertical: SPACE[2],
  },
  box: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: STROKE.contour,
    borderRadius: SPACE[1],
  },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: 1 },
});
