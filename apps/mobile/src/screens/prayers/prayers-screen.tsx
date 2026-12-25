import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { Prayer } from '../../devotions/prayer-catalogue';
import type { ScreenShape } from '../../layout/screen-shape';
import { StillThread } from '../../light/still-thread';
import { useTodayView } from '../../liturgy/use-today-view';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { useBlockShape } from '../../ui/block';
import { BelowStatusBar, Screen, ScreenTitle, useThreadMargins } from '../../ui/screen';
import { Touchable } from '../../ui/touchable';
import { DEVOTION_LINKS, listPrayerSections, type DevotionLink } from './prayer-list';

/** Hauteur du bloc principal, comme sur Aujourd'hui : un cinquième de l'écran, sous le pouce. */
const MAIN_ACTION = { share: 0.21, atLeast: 132, onSmallScreen: 104, onTablet: 176 } as const;
/** Hauteur des autres blocs, au moins. */
const OTHER_ACTION_HEIGHT = 76;
/** En dessous, l'écran est petit : le bloc laisse sa place au reste. */
const SMALL_SCREEN_HEIGHT = 700;

function selectActionHeight({ isTablet, height }: ScreenShape): number {
  if (isTablet) return MAIN_ACTION.onTablet;
  if (height <= SMALL_SCREEN_HEIGHT) return MAIN_ACTION.onSmallScreen;
  return Math.max(MAIN_ACTION.atLeast, height * MAIN_ACTION.share);
}

/** Écran Prières : les dévotions qui ont leur écran, puis chaque prière que l'app possède, par groupe. */
export function PrayersScreen() {
  const { day } = useTodayView();
  const { tabSpace } = useBottomSpace();
  return (
    <Screen>
      <StillThread color={day?.color?.color ?? null} />
      <BelowStatusBar>
        <ScrollView contentContainerStyle={{ paddingBottom: tabSpace + SPACE[6] }}>
          <ScreenTitle>Prières</ScreenTitle>
          <View style={styles.devotions}>
            {DEVOTION_LINKS.map((link, index) => (
              <DevotionBlock key={link.address} link={link} isMain={index === 0} />
            ))}
          </View>
          {listPrayerSections().map(({ group, title, prayers }) => (
            <PrayerGroupList key={group} title={title} prayers={prayers} />
          ))}
        </ScrollView>
      </BelowStatusBar>
    </Screen>
  );
}

/** Bloc d'une dévotion. Un seul grand coin rond pour tout le groupe : celui du premier bloc. */
function DevotionBlock({ link, isMain }: { readonly link: DevotionLink; readonly isMain: boolean }) {
  const { shape, margins } = useAppTheme();
  const { settings } = useSettings();
  const router = useRouter();
  const blockShape = useBlockShape(isMain ? 'blockLit' : 'block');
  const smallCorner =
    settings.hand === 'left' ? { borderTopRightRadius: RADIUS.small } : { borderTopLeftRadius: RADIUS.small };
  const minHeight = isMain ? selectActionHeight(shape) : OTHER_ACTION_HEIGHT;
  return (
    <Touchable
      onPress={() => router.navigate(link.address)}
      style={[
        blockShape,
        !isMain && smallCorner,
        styles.devotion,
        { minHeight, paddingHorizontal: margins.margin },
      ]}
    >
      <AppText type={isMain ? 'part' : 'block'}>{link.title}</AppText>
      {link.detail !== null && (
        <AppText type="small" tone="inkSoft">
          {link.detail}
        </AppText>
      )}
    </Touchable>
  );
}

type PrayerGroupListProps = { readonly title: string; readonly prayers: readonly Prayer[] };

/** Un groupe : son nom, puis une ligne par prière, sur toute la largeur. */
function PrayerGroupList({ title, prayers }: PrayerGroupListProps) {
  const sides = useThreadMargins();
  const router = useRouter();
  return (
    <View style={styles.group}>
      <AppText type="block" heading style={sides}>
        {title}
      </AppText>
      {prayers.map((prayer) => (
        <Touchable
          key={prayer.id}
          onPress={() => router.navigate({ pathname: '/priere/[id]', params: { id: prayer.id } })}
          style={[sides, styles.prayer]}
        >
          <AppText type="ui">{prayer.title}</AppText>
        </Touchable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  devotions: { gap: SPACE[1] },
  devotion: { justifyContent: 'flex-end', gap: SPACE[1], paddingVertical: SPACE[3], overflow: 'hidden' },
  group: { paddingTop: SPACE[8] },
  prayer: { paddingVertical: SPACE[2] },
});
