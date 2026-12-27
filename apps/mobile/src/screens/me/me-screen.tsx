import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useDiary } from '../../companion/use-diary';
import { useExamination } from '../../companion/use-texts';
import { usePersonal } from '../../personal/use-personal';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ScrollPage, SectionTitle } from '../../ui/page';
import { PictureBand } from '../../ui/picture-cards';
import { RoundButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { countWords } from '../confession/fault-words';
import { useReminderWords } from '../confession/use-reminder-words';
import { CandleCard } from './candle-card';
import { Favourites } from './favourites';
import { Intentions } from './intentions';
import { PortraitView } from './portrait-view';

/** Onglet « Moi » : le profil, le cierge, les favoris, les intentions et les versets gardés. */
export function MeScreen() {
  const router = useRouter();
  const hasConfession = useExamination() !== null;
  const reminderWords = useReminderWords();
  return (
    <ScrollPage bottom="tabs">
      <Identity />
      <CandleCard />
      <SectionTitle>Favoris</SectionTitle>
      <Favourites />
      <SectionTitle>Mes intentions</SectionTitle>
      <Intentions />
      <SectionTitle>Mes écrits</SectionTitle>
      <NotebookBand />
      <RowGroup>
        <Row
          title="Mes versets"
          text="Surlignés, signets et notes"
          onPress={() => router.navigate('/bible/versets')}
        />
        {hasConfession && (
          <Row title="Rappel de confession" text={reminderWords} onPress={() => router.navigate('/rappel')} />
        )}
      </RowGroup>
    </ScrollPage>
  );
}

/** « Mon cahier », si l'app a l'examen de conscience qui le remplit. */
function NotebookBand() {
  const router = useRouter();
  const ground = useSectionGround('gold');
  const { notebook } = useDiary();
  if (useExamination() === null) return null;
  return (
    <View style={styles.notebook}>
      <PictureBand
        gravure="cahier"
        focus={[50, 60]}
        ground={ground}
        title="Mon cahier"
        text={
          notebook.length === 0 ? 'Résolutions, conseils, pénitence' : countWords(notebook.length, 'note')
        }
        onPress={() => router.navigate('/cahier')}
      />
    </View>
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
  notebook: { paddingBottom: SPACE[3] },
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
