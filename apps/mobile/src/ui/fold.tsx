import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Icon } from './icon';
import { Touchable } from './touchable';

const ARROW_SIZE = 18;
const MARK_SIZE = 30;

type FoldProps = {
  readonly title: string;
  readonly text?: string;
  /** Lettre ou chiffre dans un rond, devant le titre. */
  readonly mark?: string;
  /** Vrai : le rond est plein, quelque chose est coché dedans. */
  readonly isMarked?: boolean;
  readonly isInitiallyOpen?: boolean;
  readonly children: ReactNode;
};

/** Ligne qui se déplie, dans une carte (`RowGroup`). Son contenu n'est monté qu'ouvert. */
export function Fold({ title, text, mark, isMarked = false, isInitiallyOpen = false, children }: FoldProps) {
  const { colors, duration } = useAppTheme();
  const [isOpen, setOpen] = useState(isInitiallyOpen);
  return (
    <View>
      <Touchable
        accessibilityLabel={text === undefined ? title : `${title}, ${text}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setOpen(!isOpen)}
        style={styles.head}
      >
        {mark !== undefined && (
          <View
            style={[
              styles.mark,
              { borderColor: colors.hairline },
              isMarked && { backgroundColor: colors.rubric, borderColor: colors.rubric },
            ]}
          >
            <AppText type="tab" style={isMarked && { color: colors.background }}>
              {mark}
            </AppText>
          </View>
        )}
        <View style={styles.words}>
          <AppText type="label">{title}</AppText>
          {text !== undefined && (
            <AppText type="small" family={FONT.text} tone="inkSoft">
              {text}
            </AppText>
          )}
        </View>
        <Icon name={isOpen ? 'up' : 'down'} size={ARROW_SIZE} color={colors.inkSoft} />
      </Touchable>
      {isOpen && <Animated.View entering={FadeIn.duration(duration.medium)}>{children}</Animated.View>}
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    minHeight: 56,
    paddingVertical: SPACE[2],
  },
  mark: {
    width: MARK_SIZE,
    height: MARK_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.round,
  },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: 2 },
});
