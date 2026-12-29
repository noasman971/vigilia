import { usePathname } from 'expo-router';
import { useTabTrigger } from 'expo-router/ui';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { describeTiming } from '../light/motion';
import { useSettings } from '../preferences/settings-context';
import { useBars } from '../reading/bars-context';
import { useHasReadingRow, type ReadingTab } from '../reading/reading-row-presence';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';
import { SlidingBar } from './sliding-bar';
import { TAB_MARK, TAB_MARK_WIDTH, TabFace } from './tab-face';
import { noteTabPath } from './last-tab';
import { arrangeTabs, HIDDEN_TABS, type Tab, type TabCell } from './tabs';
import { useBottomSpace } from './use-bottom-space';

/** Largeur de la barre sur tablette, en dp : les onglets restent sous le pouce. */
const TABLET_WIDTH = 620;

/** Barre des cinq onglets : icône et nom, sur deux rangées si le texte est grand. */
export function TabRim() {
  const { settings } = useSettings();
  const { hasTwoTabRows, tabRowHeight, readingRimHeight, readingSpace, inset } = useBottomSpace();
  const { show } = useBars();
  const pathname = usePathname();
  const isSharing = useSharedLine();
  const frame = useTabFrame(isSharing);

  // Les barres cachées pendant une lecture reviennent sur l'écran suivant, même atteint par « Retour ».
  useEffect(() => {
    noteTabPath(pathname);
    show();
  }, [pathname, show]);

  const rowHeight = isSharing ? readingRimHeight - STROKE.hair : tabRowHeight;
  return (
    <SlidingBar bottom={0} travel={readingSpace} style={frame.bar}>
      <View accessibilityRole="tablist" style={[{ paddingBottom: inset }, frame.list]}>
        {arrangeTabs(settings.hand, hasTwoTabRows).map((row) => (
          <TabRow key={row[0]?.tab.name} row={row} height={rowHeight} />
        ))}
      </View>
    </SlidingBar>
  );
}

/** Vrai si la page de cet onglet est à l'écran, avec sa rangée de lecture. */
function useShownReadingRow(tab: ReadingTab): boolean {
  const hasReadingRow = useHasReadingRow(tab);
  const { isFocused } = useTabTrigger({ name: tab }).triggerProps;
  return hasReadingRow && isFocused;
}

/** Vrai si une rangée de lecture partage la ligne des onglets : celle de la messe, ou de l'office. */
function useSharedLine(): boolean {
  const { isOneLine } = useBottomSpace();
  const isReadingMass = useShownReadingRow('mass');
  const isReadingOffice = useShownReadingRow('office');
  return isOneLine && (isReadingMass || isReadingOffice);
}

/** Place de la barre et de sa liste, du côté du pouce si elles ne prennent pas toute la largeur. */
function useTabFrame(isSharing: boolean): { readonly bar: ViewStyle; readonly list: ViewStyle } {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  const { left, right } = useSafeAreaInsets();
  const { tabsWidth } = useBottomSpace();
  const isLeftHand = settings.hand === 'left';
  if (isSharing) {
    const bar: ViewStyle = isLeftHand
      ? { right: 'auto', width: tabsWidth + left, paddingLeft: left, borderRightWidth: STROKE.hair }
      : { left: 'auto', width: tabsWidth + right, paddingRight: right, borderLeftWidth: STROKE.hair };
    return { bar, list: {} };
  }
  const list: ViewStyle = { width: TABLET_WIDTH, alignSelf: isLeftHand ? 'flex-start' : 'flex-end' };
  return { bar: { paddingLeft: left, paddingRight: right }, list: shape.isTablet ? list : {} };
}

/** Une rangée d'onglets. Le trait rouge glisse d'un onglet à l'autre. */
function TabRow({ row, height }: { readonly row: readonly TabCell[]; readonly height: number }) {
  const { hasIconsBeside, hasTwoTabRows } = useBottomSpace();
  const { duration } = useAppTheme();
  const [active, setActive] = useState<TabFrame | null>(null);
  const x = useSharedValue<number | null>(null);
  const middle = active === null ? null : active.x + active.width / 2;
  useEffect(() => {
    if (middle === null) return;
    x.set(x.get() === null ? middle : withTiming(middle, describeTiming(duration.page)));
  }, [middle, duration.page, x]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: (x.get() ?? 0) - TAB_MARK_WIDTH / 2 }],
  }));
  const slides = !hasIconsBeside && !hasTwoTabRows;
  return (
    <View style={styles.row}>
      {row.map((cell) => (
        <TabButton
          key={cell.tab.name}
          cell={cell}
          row={row}
          height={height}
          onActive={slides ? setActive : undefined}
        />
      ))}
      {slides && active !== null && <Animated.View style={[styles.slidingMark, TAB_MARK, motion]} />}
    </View>
  );
}

type TabFrame = { readonly x: number; readonly width: number };

type TabButtonProps = {
  /** Reçoit la place de l'onglet actif ; sans elle, il porte lui-même son trait. */
  readonly onActive?: (frame: TabFrame) => void;
  readonly cell: TabCell;
  readonly row: readonly TabCell[];
  readonly height: number;
};

/**
 * Un onglet. Déjà actif, il ne navigue pas ; le routeur envoie quand même `tabPress` à son écran, qui peut
 * alors ouvrir la liste des parties.
 */
function TabButton({ cell, row, height, onActive }: TabButtonProps) {
  const { name } = cell.tab;
  const { isFocused: isOnTab, onPress, onLongPress } = useTabTrigger({ name }).triggerProps;
  const isUnderTab = useIsUnderTab(name);
  const isFocused = isOnTab || isUnderTab;
  const [frame, setFrame] = useState<TabFrame | null>(null);
  useEffect(() => {
    if (isFocused && frame !== null) onActive?.(frame);
  }, [isFocused, frame, onActive]);
  return (
    <TabFace
      {...{ cell, row, height, isFocused, onPress, onLongPress }}
      hasMark={isFocused && onActive === undefined}
      onLayout={({ nativeEvent: { layout } }) => setFrame({ x: layout.x, width: layout.width })}
    />
  );
}

/** Vrai si l'écran ouvert est rangé sous cet onglet : l'office et les prières, sous Découvrir. */
function useIsUnderTab(name: Tab['name']): boolean {
  const pathname = usePathname();
  return HIDDEN_TABS.some(({ path, parent }) => parent === name && path === pathname);
}

const styles = StyleSheet.create({
  slidingMark: {
    position: 'absolute',
    top: -STROKE.hair,
    left: 0,
    width: TAB_MARK_WIDTH,
    height: STROKE.strong,
  },
  row: { flexDirection: 'row' },
});
