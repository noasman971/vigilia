import { useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { useContentState } from '../../content/content-context';
import { usePersonal } from '../../personal/use-personal';
import { readContentFacts } from '../../sheets/text-provenance';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { AboutGroup } from './about-group';
import { CanonNamesRow } from './canon-names-row';
import { MyDataGroup } from './my-data-group';
import { ReadingSample } from './reading-sample';
import { SettingGroupView } from './setting-group-view';
import { SETTING_GROUPS } from './setting-groups';

/** Écran Réglages : ce qui se lit d'abord, puis la messe, le chapelet, le confort, et ce que l'app garde. */
export function SettingsScreen() {
  // Effacer ou restaurer remonte la ligne des noms : ses champs repartent des réglages, pas de ce qui était tapé.
  const [replacedCount, setReplacedCount] = useState(0);
  const { state } = useContentState();
  const hasFrench = state.status === 'ready' && readContentFacts(state.content.rows).hasFrench;
  return (
    <KeyboardRoom>
      <ScrollPage bottom="alone" header={<PageHeader title="Réglages" />}>
        {SETTING_GROUPS.map((group) => (
          <Fragment key={group.id}>
            <SettingGroupView group={group} hasFrench={hasFrench}>
              {group.id === 'mass' ? <CanonNamesRow key={replacedCount} /> : undefined}
            </SettingGroupView>
            {group.id === 'reading' && <ReadingSample />}
          </Fragment>
        ))}
        <ProfileGroup />
        <MyDataGroup onReplaced={() => setReplacedCount((count) => count + 1)} />
        <AboutGroup />
      </ScrollPage>
    </KeyboardRoom>
  );
}

/** « Moi » : le chemin vers le prénom et l'image. */
function ProfileGroup() {
  const router = useRouter();
  const { firstName } = usePersonal();
  return (
    <>
      <SectionTitle>Moi</SectionTitle>
      <RowGroup>
        <Row
          title="Mon profil"
          text={firstName === '' ? 'Prénom et image' : firstName}
          onPress={() => router.navigate('/profil')}
        />
      </RowGroup>
    </>
  );
}
