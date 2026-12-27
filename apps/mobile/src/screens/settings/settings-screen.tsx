import { useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SPACE } from '../../theme/tokens';
import { PrayerWords } from '../../companion/prayer-words';
import { useMassWords } from '../../companion/use-texts';
import { usePersonal } from '../../personal/use-personal';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { useReminderWords } from '../confession/use-reminder-words';
import { AboutGroup } from './about-group';
import { CanonNamesRow } from './canon-names-row';
import { MyDataGroup } from './my-data-group';
import { ReadingSample } from './reading-sample';
import { SettingGroupView } from './setting-group-view';
import { COMPANION_GROUPS, OTHER_GROUPS, SETTING_GROUPS } from './setting-groups';

/** Écran Réglages : ce qui se lit d'abord, puis la messe, le chapelet, le confort, et ce que l'app garde. */
export function SettingsScreen() {
  // Effacer ou restaurer remonte la ligne des noms : ses champs repartent des réglages, pas de ce qui était tapé.
  const [replacedCount, setReplacedCount] = useState(0);
  const hasFrench = useMassWords() !== null;
  return (
    <KeyboardRoom>
      <ScrollPage bottom="alone" header={<PageHeader title="Réglages" />}>
        {(hasFrench ? COMPANION_GROUPS : SETTING_GROUPS).map((group) => (
          <Fragment key={group.id}>
            <SettingGroupView group={group} hasFrench={hasFrench}>
              {group.id === 'mass' ? <CanonNamesRow key={replacedCount} /> : undefined}
            </SettingGroupView>
            {group.id === 'reading' && (hasFrench ? <LetterSample /> : <ReadingSample />)}
          </Fragment>
        ))}
        <ProfileGroup />
        {hasFrench &&
          OTHER_GROUPS.map((group) => <SettingGroupView key={group.id} group={group} hasFrench />)}
        <MyDataGroup onReplaced={() => setReplacedCount((count) => count + 1)} />
        <AboutGroup />
      </ScrollPage>
    </KeyboardRoom>
  );
}

/** Quelques mots de la messe, dans la lettre, la taille et l'interligne choisis. */
function LetterSample() {
  return (
    <View style={styles.sample}>
      <PrayerWords text="Dóminus vobíscum." language="la" />
    </View>
  );
}

/** « Moi » : le chemin vers le prénom et l'image. */
function ProfileGroup() {
  const router = useRouter();
  const { firstName } = usePersonal();
  const hasFrench = useMassWords() !== null;
  const reminderWords = useReminderWords('Arrêté');
  return (
    <>
      <SectionTitle>Moi</SectionTitle>
      <RowGroup>
        <Row
          title="Mon profil"
          text={firstName === '' ? 'Prénom et image' : firstName}
          onPress={() => router.navigate('/profil')}
        />
        {hasFrench && (
          <Row title="Rappel de confession" text={reminderWords} onPress={() => router.navigate('/rappel')} />
        )}
        {hasFrench && <Row title="Mes versets" onPress={() => router.navigate('/bible/versets')} />}
      </RowGroup>
    </>
  );
}

const styles = StyleSheet.create({ sample: { paddingHorizontal: SPACE[5] + 2, paddingTop: SPACE[4] } });
