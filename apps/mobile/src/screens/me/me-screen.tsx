import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { usePersonal } from '../../personal/use-personal';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { ScrollPage, SectionTitle } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { CandleCard } from './candle-card';
import { Favourites } from './favourites';
import { Intentions } from './intentions';
import { PortraitView } from './portrait-view';

/** Onglet « Moi » : le profil, le cierge, les favoris, les intentions et les versets gardés. */
export function MeScreen() {
  const router = useRouter();
  return (
    <ScrollPage bottom="tabs">
      <Identity />
      <CandleCard />
      <SectionTitle>Favoris</SectionTitle>
      <Favourites />
      <SectionTitle>Mes intentions</SectionTitle>
      <Intentions />
      <SectionTitle>Mes écrits</SectionTitle>
      <RowGroup>
        <Row
          title="Mes versets"
          text="Surlignés, signets et notes"
          onPress={() => router.navigate('/bible/versets')}
        />
      </RowGroup>
    </ScrollPage>
  );
}

/** Portrait et prénom, vers « Mon profil » ; à côté, les réglages. */
function Identity() {
  const router = useRouter();
  const { firstName, portrait } = usePersonal();
  const hasName = firstName !== '';
  return (
    <View style={styles.identity}>
      <Touchable
        accessibilityLabel={hasName ? `${firstName}, mon profil` : 'Moi, ajouter mon prénom'}
        onPress={() => router.navigate('/profil')}
        style={styles.profile}
      >
        <PortraitView gravure={portrait} size={58} />
        <View style={styles.names}>
          <AppText type="mass" heading>
            {hasName ? firstName : 'Moi'}
          </AppText>
          {!hasName && (
            <AppText type="small" family={FONT.text} tone="inkSoft">
              Ajouter mon prénom
            </AppText>
          )}
        </View>
      </Touchable>
      <RoundButton icon="settings" label="Réglages" isOnBlock onPress={() => router.navigate('/reglages')} />
    </View>
  );
}

const styles = StyleSheet.create({
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingHorizontal: SPACE[5],
    paddingTop: SPACE[5],
    paddingBottom: SPACE[4],
  },
  profile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[4],
  },
  names: { flex: 1 },
});
