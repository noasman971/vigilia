import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTodayView } from '../../liturgy/use-today-view';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useDayGround, useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { PAGE_MARGIN, PageTitle, ScrollPage } from '../../ui/page';
import { PictureTile } from '../../ui/picture-cards';
import { Touchable } from '../../ui/touchable';
import { describeSeason } from './season-page';

/** Découvrir : la recherche, le temps liturgique, puis chaque partie de l'app sous sa gravure. */
export function DiscoverScreen() {
  return (
    <ScrollPage bottom="tabs">
      <PageTitle>Découvrir</PageTitle>
      <SearchLink />
      <View style={styles.tiles}>
        <SeasonTile />
        <PartTiles />
      </View>
    </ScrollPage>
  );
}

/** Champ qui ouvre la recherche : on écrit là-bas. */
function SearchLink() {
  const router = useRouter();
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel="Rechercher"
      onPress={() => router.navigate('/recherche')}
      style={[styles.search, { backgroundColor: colors.block }]}
    >
      <Icon name="search" color={colors.inkSoft} />
      <AppText type="ui" family={FONT.text} tone="inkSoft" style={styles.searchWords}>
        Un mot, une fête, une prière
      </AppText>
    </Touchable>
  );
}

function SeasonTile() {
  const router = useRouter();
  const { date, day } = useTodayView();
  const { title, gravure } = describeSeason(date);
  return (
    <PictureTile
      isWide
      gravure={gravure}
      focus={[50, 30]}
      ground={useDayGround(day?.color?.color ?? null)}
      title={title}
      text={day?.title}
      textLanguage="la"
      onPress={() => router.navigate('/saison')}
    />
  );
}

function PartTiles() {
  const router = useRouter();
  return (
    <>
      <PictureTile
        gravure="jour"
        ground={useSectionGround('green')}
        title="Prières"
        onPress={() => router.navigate('/prieres')}
      />
      <PictureTile
        gravure="chapelet"
        ground={useSectionGround('azure')}
        title="Chapelets"
        onPress={() => router.navigate('/chapelets')}
      />
      <PictureTile
        gravure="choeur"
        ground={useSectionGround('gold')}
        title="Les heures"
        onPress={() => router.navigate('/office')}
      />
      <PictureTile
        gravure="f-toussaint"
        ground={useSectionGround('rose')}
        title="Grandes fêtes"
        onPress={() => router.navigate('/fetes')}
      />
      <PictureTile
        isWide
        gravure="livres"
        focus={[50, 45]}
        ground={useSectionGround('red')}
        title="Bible"
        onPress={() => router.navigate('/bible')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    marginHorizontal: PAGE_MARGIN,
    marginBottom: SPACE[4],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[2],
    borderRadius: RADIUS.round,
  },
  searchWords: { flexGrow: 1, flexShrink: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[3], paddingHorizontal: PAGE_MARGIN },
});
