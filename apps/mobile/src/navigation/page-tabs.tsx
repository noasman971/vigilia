import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';
import { readLastTab } from './last-tab';
import { TabFace } from './tab-face';
import { arrangeTabs, type Tab } from './tabs';
import { useBottomSpace } from './use-bottom-space';

/**
 * Barre d'onglets au bas d'un écran posé par-dessus les onglets : la même, à la même place. L'onglet d'où l'on vient reste
 * allumé ; un appui ferme l'écran et y ramène.
 */
export function PageTabs() {
  const router = useRouter();
  const { colors, name } = useAppTheme();
  const { settings } = useSettings();
  const { hasTwoTabRows, tabRowHeight, inset } = useBottomSpace();
  const [active] = useState(readLastTab);
  const open = ({ path }: Tab) => {
    if (router.canDismiss()) router.dismissAll();
    router.navigate(path);
  };
  const line = name === 'light' ? colors.rim : colors.hairline;
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: inset, backgroundColor: colors.rim, borderColor: line }]}
    >
      {arrangeTabs(settings.hand, hasTwoTabRows).map((row) => (
        <View key={row[0]?.tab.name} style={styles.row}>
          {row.map((cell) => (
            <TabFace
              key={cell.tab.name}
              cell={cell}
              row={row}
              height={tabRowHeight}
              isFocused={cell.tab.name === active}
              hasMark={cell.tab.name === active}
              onPress={() => open(cell.tab)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: STROKE.hair },
  row: { flexDirection: 'row' },
});
