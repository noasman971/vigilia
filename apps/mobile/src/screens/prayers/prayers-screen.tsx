import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { ScreenShape } from '../../layout/screen-shape';
import { StillThread } from '../../light/still-thread';
import { useTodayView } from '../../liturgy/use-today-view';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { useBlockShape } from '../../ui/block';
import { BelowStatusBar, Screen, ScreenTitle, useThreadMargins } from '../../ui/screen';
import { Touchable } from '../../ui/touchable';

/** Hauteur du bloc principal, comme sur Aujourd'hui : un cinquième de l'écran, sous le pouce. */
const MAIN_ACTION = { share: 0.21, atLeast: 132, onSmallScreen: 104, onTablet: 176 } as const;
/** En dessous, l'écran est petit : le bloc laisse sa place au reste. */
const SMALL_SCREEN_HEIGHT = 700;
/** Largeur de lecture au plus, en dp. */
const TEXT_WIDTH = 560;

function selectActionHeight({ isTablet, height }: ScreenShape): number {
  if (isTablet) return MAIN_ACTION.onTablet;
  if (height <= SMALL_SCREEN_HEIGHT) return MAIN_ACTION.onSmallScreen;
  return Math.max(MAIN_ACTION.atLeast, height * MAIN_ACTION.share);
}

/** Écran Prières : ce qui vient, sans rien promettre pour aujourd'hui. */
export function PrayersScreen() {
  const { day } = useTodayView();
  const { tabSpace } = useBottomSpace();
  const sides = useThreadMargins();
  return (
    <Screen>
      <StillThread color={day?.color?.color ?? null} />
      <BelowStatusBar>
        <ScrollView contentContainerStyle={{ paddingBottom: tabSpace + SPACE[6] }}>
          <ScreenTitle>Prières</ScreenTitle>
          <RosaryAction />
          <View style={[sides, styles.later]}>
            <AppText type="ui" tone="inkSoft" style={styles.text}>
              L’Angélus, les neuvaines et les litanies viendront plus tard.
            </AppText>
          </View>
        </ScrollView>
      </BelowStatusBar>
    </Screen>
  );
}

/** Bloc du chapelet : le lien existe, et dit que la prière n'est pas encore là. */
function RosaryAction() {
  const { shape, margins } = useAppTheme();
  const blockShape = useBlockShape('blockLit');
  const router = useRouter();
  const size = { minHeight: selectActionHeight(shape), paddingHorizontal: margins.margin };
  return (
    <Touchable
      accessibilityLabel="Chapelet. Il arrive dans une prochaine version."
      onPress={() => router.navigate('/chapelet')}
      style={[blockShape, styles.action, size]}
    >
      <AppText type="part">Chapelet</AppText>
      <AppText type="small" tone="inkSoft">
        Il arrive dans une prochaine version.
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  action: { justifyContent: 'flex-end', gap: SPACE[1], paddingVertical: SPACE[3], overflow: 'hidden' },
  later: { paddingTop: SPACE[3] },
  text: { maxWidth: TEXT_WIDTH },
});
