import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { listBooks } from '../../books/book-texts';
import { nameDay } from '../../companion/texts';
import { useDayWords, useDevotions } from '../../companion/use-texts';
import { useBookLibrary } from '../../library/library-context';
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
import { useLectioSummary } from '../lectio/use-lectio';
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
        Une prière, un livre, un saint
      </AppText>
    </Touchable>
  );
}

function SeasonTile() {
  const router = useRouter();
  const { date, day } = useTodayView();
  const { title, gravure, focus } = describeSeason(date);
  const frenchTitle = nameDay(useDayWords(), date);
  return (
    <PictureTile
      isWide
      gravure={gravure}
      focus={focus}
      ground={useDayGround(day?.color?.color ?? null)}
      title={title}
      text={frenchTitle ?? day?.title}
      textLanguage={frenchTitle === null ? 'la' : 'fr'}
      onPress={() => router.navigate('/saison')}
    />
  );
}

/** Chaque partie de l'app. Sans livres, la Bible à leur place ; sans vies de saints, pas de tuile pour eux. */
function PartTiles() {
  const router = useRouter();
  const lectio = useLectioSummary();
  const { saints, shelf } = useDevotions();
  const books = listBooks(useBookLibrary());
  const [hasBooks, hasSaints] = [shelf.length > 0 || books.length > 0, saints.length > 0];
  const grounds = {
    brown: useSectionGround('brown'),
    green: useSectionGround('green'),
    azure: useSectionGround('azure'),
    purple: useSectionGround('purple'),
    gold: useSectionGround('gold'),
    red: useSectionGround('red'),
    rose: useSectionGround('rose'),
  };
  return (
    <>
      {lectio !== null && (
        <PictureTile
          gravure={lectio.gravure}
          focus={[50, 35]}
          ground={grounds.brown}
          title="Lectio divina"
          onPress={() => router.navigate('/lectio')}
        />
      )}
      <PictureTile
        gravure="jour"
        ground={grounds.green}
        title="Prières"
        onPress={() => router.navigate('/prieres')}
      />
      <PictureTile
        gravure="chapelet"
        ground={grounds.azure}
        title="Chapelets"
        onPress={() => router.navigate('/chapelets')}
      />
      <PictureTile
        gravure="confession"
        focus={[50, 40]}
        ground={grounds.purple}
        title="Confession"
        onPress={() => router.navigate('/confession')}
      />
      <PictureTile
        gravure="choeur"
        ground={grounds.gold}
        title="Les heures"
        onPress={() => router.navigate('/office')}
      />
      <PictureTile
        gravure="livres"
        focus={[50, 45]}
        ground={grounds.red}
        title={hasBooks ? 'Livres' : 'Bible'}
        onPress={() => router.navigate(hasBooks ? '/livres' : '/bible')}
      />
      {hasSaints && (
        <PictureTile
          gravure="f-toussaint"
          ground={grounds.rose}
          title="Les saints"
          onPress={() => router.navigate('/saints')}
        />
      )}
      <PictureTile
        gravure="f-dieu"
        ground={grounds.azure}
        title="Grandes fêtes"
        onPress={() => router.navigate('/fetes')}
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
