import { useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SPACE } from '../../theme/tokens';
import { PrayerWords } from '../../companion/prayer-words';
import { hasFrenchMass, hasMassNotes, hasNotesOfKind } from '../../companion/mass-words';
import { hasTwoTongues } from '../../companion/texts';
import { useDevotions, useMassWords } from '../../companion/use-texts';
import { readDioceses } from '../../dioceses/diocese-library';
import { useLibrary } from '../../library/library-context';
import { usePersonal } from '../../personal/use-personal';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SwitchRow } from '../../ui/switch-row';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { useReminderWords } from '../confession/use-reminder-words';
import { RemindersLink } from '../reminders/reminders-link';
import { AboutGroup } from './about-group';
import { CanonNamesRow } from './canon-names-row';
import { DioceseRow } from './diocese-row';
import { MyDataGroup } from './my-data-group';
import { SettingGroupView } from './setting-group-view';
import { FIRST_GROUPS, OTHER_GROUPS, type SettingTexts } from './setting-groups';

/** Écran Réglages : la lumière et la lecture d'abord, puis la messe, le chapelet, le confort, et ce que l'app garde. */
export function SettingsScreen() {
  // Effacer ou restaurer remonte la ligne des noms, dont les champs repartent des réglages et non de ce qui était tapé, et le
  // groupe « Moi », dont la ligne des rappels relit les neuvaines.
  const [replacedCount, setReplacedCount] = useState(0);
  const texts = useSettingTexts();
  const hasDioceses = readDioceses(useLibrary()).length > 0;
  // Une liste, et pas un fragment : la carte met un filet entre ses enfants, qu'elle compte.
  const canonRows = [
    ...(hasDioceses ? [<DioceseRow key="diocese" />] : []),
    <CanonNamesRow key={`names-${replacedCount}`} />,
  ];
  return (
    <KeyboardRoom>
      <ScrollPage bottom="alone" header={<PageHeader title="Réglages" />}>
        <RowGroup>
          <PhoneLightRow />
        </RowGroup>
        {FIRST_GROUPS.map((group) => (
          <Fragment key={group.id}>
            <SettingGroupView group={group} texts={texts}>
              {group.id === 'mass' ? canonRows : undefined}
            </SettingGroupView>
            {group.id === 'reading' && <ReadingSample />}
          </Fragment>
        ))}
        <ProfileGroup key={`me-${replacedCount}`} />
        {OTHER_GROUPS.map((group) => (
          <SettingGroupView key={group.id} group={group} texts={texts} />
        ))}
        <MyDataGroup onReplaced={() => setReplacedCount((count) => count + 1)} />
        <AboutGroup />
      </ScrollPage>
    </KeyboardRoom>
  );
}

/** Réglages qui agissent avec les textes de cette app. */
function useSettingTexts(): SettingTexts {
  const words = useMassWords();
  const { prayers } = useDevotions();
  const library = useLibrary();
  return {
    hasFrench: hasFrenchMass(words) || prayers.some(hasTwoTongues),
    hasMassNotes: hasMassNotes(words),
    hasMassGestures: hasNotesOfKind(words, 'g'),
    hasServerCues: hasNotesOfKind(words, 's'),
    hasRosaryForms: library?.rosary != null,
  };
}

/** La lumière que le téléphone demande, avant celles qu'on choisit : une fois l'une d'elles prise, c'est le retour. */
function PhoneLightRow() {
  const { name } = useAppTheme();
  const { settings, updateSettings } = useSettings();
  return (
    <SwitchRow
      label="Clair ou sombre, comme le téléphone"
      value={settings.theme === 'system'}
      onChange={(isSystem) => updateSettings({ theme: isSystem ? 'system' : name })}
    />
  );
}

/** Quelques mots de la messe, à la taille et à l'interligne choisis. */
function ReadingSample() {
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
        <RemindersLink />
        <Row title="Rappel de confession" text={reminderWords} onPress={() => router.navigate('/rappel')} />
        <Row title="Mes versets" onPress={() => router.navigate('/bible/versets')} />
      </RowGroup>
    </>
  );
}

const styles = StyleSheet.create({ sample: { paddingHorizontal: SPACE[5] + 2, paddingTop: SPACE[4] } });
