import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { Icon } from '../ui/icon';
import { Touchable } from '../ui/touchable';
import { describeTabIcon, hasRoomForIcon, type TabCell } from './tabs';
import { useBottomSpace } from './use-bottom-space';

/** Largeur du trait rouge de l'onglet allumé, en dp. */
export const TAB_MARK_WIDTH = 48;

type TabFaceProps = Pick<ComponentProps<typeof Touchable>, 'onPress' | 'onLongPress' | 'onLayout'> & {
  readonly cell: TabCell;
  readonly row: readonly TabCell[];
  readonly height: number;
  readonly isFocused: boolean;
  /** Vrai : l'onglet porte lui-même son trait rouge. */
  readonly hasMark: boolean;
};

/** Un onglet : son icône, son nom, et son trait s'il est allumé. */
export function TabFace({ cell, row, height, isFocused, hasMark, ...touch }: TabFaceProps) {
  const { colors, shape } = useAppTheme();
  const { hasIconsBeside } = useBottomSpace();
  const { tab, share } = cell;
  const ink = isFocused ? colors.onRim : colors.onRimSoft;
  const { size, start, gap } = describeTabIcon(shape);
  const beside = [styles.besideIcon, { paddingLeft: start, gap }];
  return (
    <Touchable
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: isFocused }}
      {...touch}
      style={[{ flex: share, height }, hasIconsBeside ? beside : styles.underIcon]}
    >
      {(!hasIconsBeside || hasRoomForIcon(cell, row, shape)) && (
        <Icon name={tab.icon} size={size} color={ink} />
      )}
      <AppText
        type="tab"
        family={isFocused ? FONT.touchStrong : FONT.touch}
        numberOfLines={1}
        style={{ color: ink }}
      >
        {tab.label}
      </AppText>
      {hasMark && <View style={[hasIconsBeside ? styles.markBeside : styles.markAbove, TAB_MARK]} />}
    </Touchable>
  );
}

/** Le trait rouge de la maquette, sur la barre brune des trois thèmes. */
export const TAB_MARK = { backgroundColor: '#c8372f' } as const;

const styles = StyleSheet.create({
  underIcon: { alignItems: 'center', gap: 2 },
  besideIcon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' },
  markAbove: {
    position: 'absolute',
    top: -STROKE.hair,
    left: '50%',
    marginLeft: -TAB_MARK_WIDTH / 2,
    width: TAB_MARK_WIDTH,
    height: STROKE.strong,
  },
  markBeside: { position: 'absolute', top: 0, bottom: 0, left: 0, width: STROKE.strong },
});
