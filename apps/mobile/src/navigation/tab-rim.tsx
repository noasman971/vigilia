import { usePathname } from 'expo-router';
import { useTabTrigger } from 'expo-router/ui';
import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../preferences/settings-context';
import { useBars } from '../reading/bars-context';
import { useHasReadingRow, type ReadingTab } from '../reading/reading-row-presence';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { Icon } from '../ui/icon';
import { Touchable } from '../ui/touchable';
import { SlidingBar } from './sliding-bar';
import { arrangeTabs, describeTabIcon, HIDDEN_TABS, hasRoomForIcon, type Tab, type TabCell } from './tabs';
import { useBottomSpace } from './use-bottom-space';

/** Largeur de la barre sur tablette, en dp : les onglets restent sous le pouce. */
const TABLET_WIDTH = 620;
/** Le trait de l'onglet actif laisse cette part de chaque côté. */
const MARK_INSET = '20%';

/** Barre des cinq onglets : icône et nom, sur deux rangées si le texte est grand. */
export function TabRim() {
  const { settings } = useSettings();
  const { hasTwoTabRows, tabRowHeight, readingRimHeight, readingSpace, inset } = useBottomSpace();
  const { show } = useBars();
  const pathname = usePathname();
  const isSharing = useSharedLine();
  const frame = useTabFrame(isSharing);

  // Les barres cachées pendant une lecture reviennent sur l'écran suivant, même atteint par « Retour ».
  useEffect(() => show(), [pathname, show]);

  const rowHeight = isSharing ? readingRimHeight - STROKE.hair : tabRowHeight;
  return (
    <SlidingBar bottom={0} travel={readingSpace} style={frame.bar}>
      <View accessibilityRole="tablist" style={[{ paddingBottom: inset }, frame.list]}>
        {arrangeTabs(settings.hand, hasTwoTabRows).map((row) => (
          <View key={row[0]?.tab.name} style={styles.row}>
            {row.map((cell) => (
              <TabButton key={cell.tab.name} cell={cell} row={row} height={rowHeight} />
            ))}
          </View>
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

type TabButtonProps = {
  readonly cell: TabCell;
  readonly row: readonly TabCell[];
  readonly height: number;
};

/**
 * Un onglet. Déjà actif, il ne navigue pas ; le routeur envoie quand même `tabPress` à son écran, qui peut
 * alors ouvrir la liste des parties.
 */
function TabButton({ cell, row, height }: TabButtonProps) {
  const { colors, shape } = useAppTheme();
  const { hasIconsBeside } = useBottomSpace();
  const { tab, share } = cell;
  const { isFocused: isOnTab, onPress, onLongPress } = useTabTrigger({ name: tab.name }).triggerProps;
  const isUnderTab = useIsUnderTab(tab.name);
  const isFocused = isOnTab || isUnderTab;
  const ink = isFocused ? colors.onRim : colors.onRimSoft;
  const { size, start, gap } = describeTabIcon(shape);
  const beside = [styles.besideIcon, { paddingLeft: start, gap }];
  return (
    <Touchable
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: isFocused }}
      onPress={onPress}
      onLongPress={onLongPress}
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
      {isFocused && <View style={[hasIconsBeside ? styles.markBeside : styles.markAbove, styles.mark]} />}
    </Touchable>
  );
}

/** Vrai si l'écran ouvert est rangé sous cet onglet : l'office et les prières, sous Découvrir. */
function useIsUnderTab(name: Tab['name']): boolean {
  const pathname = usePathname();
  return HIDDEN_TABS.some(({ path, parent }) => parent === name && path === pathname);
}

const styles = StyleSheet.create({
  // Le trait rouge de la maquette, sur la barre brune des trois thèmes.
  mark: { backgroundColor: '#c8372f' },
  row: { flexDirection: 'row' },
  underIcon: { alignItems: 'center', gap: 2 },
  besideIcon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' },
  markAbove: {
    position: 'absolute',
    top: -STROKE.hair,
    left: MARK_INSET,
    right: MARK_INSET,
    height: STROKE.strong,
  },
  markBeside: { position: 'absolute', top: 0, bottom: 0, left: 0, width: STROKE.strong },
});
