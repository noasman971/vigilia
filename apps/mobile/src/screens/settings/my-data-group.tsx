import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { findSecrets } from '../../companion/diary-secrets';
import { isDiaryClosed } from '../../companion/diary-store';
import { reloadDiary, useDiary, useDiaryTrouble } from '../../companion/use-diary';
import { forgetDioceseSearch } from '../../dioceses/use-followed-diocese';
import { reloadPersonal } from '../../personal/use-personal';
import { preferences } from '../../preferences/store';
import { loadReminders } from '../../reminders/stored-reminders';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { SectionTitle } from '../../ui/page';
import { RowGroup } from '../../ui/rows';
import { SwitchRow } from '../../ui/switch-row';
import { reloadBibleNotes } from '../bible/use-bible-notes';
import { reloadBookNotes } from '../books/use-book-notes';
import { CreateBackup } from './create-backup';
import { EraseData } from './erase-data';
import { DATA_TEXTS, describeBackup } from './my-data-words';
import { Outcome } from './outcome';
import { RestoreBackup } from './restore-backup';

/** Examen, cahier et date de confession ; `null` s'il n'y en a pas, ou si le coffre ne les rend pas. */
function useSecrets() {
  const diary = useDiary();
  return isDiaryClosed(useDiaryTrouble()) ? null : findSecrets(diary);
}

const hasKeptReminders = () => loadReminders(preferences).settings.reminders.length > 0;

/**
 * « Mes données » : tout reste ici ; se garde dans un fichier, en revient, et s'efface d'ici.
 * @param onReplaced Appelé quand une restauration ou un effacement a changé les réglages d'un coup.
 */
export function MyDataGroup({ onReplaced }: { readonly onReplaced: () => void }) {
  const [hasReminders, setHasReminders] = useState(hasKeptReminders);
  // Jamais gardé, et « Non » à chaque ouverture : mettre l'examen dans un fichier se choisit chaque fois.
  const [isAddingSecrets, setAddingSecrets] = useState(false);
  const secrets = useSecrets();
  const addedSecrets = isAddingSecrets ? secrets : null;
  const refresh = () => {
    setHasReminders(hasKeptReminders());
    forgetDioceseSearch();
    setAddingSecrets(false);
    reloadPersonal();
    reloadBibleNotes();
    reloadBookNotes();
    reloadDiary();
    onReplaced();
  };
  return (
    <>
      <SectionTitle>Mes données</SectionTitle>
      <RowGroup>
        <View style={styles.words}>
          <AppText type="small" family={FONT.text}>
            {DATA_TEXTS.local}
          </AppText>
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {describeBackup(hasReminders, addedSecrets !== null)}
          </AppText>
        </View>
        {/* Une seule ligne de la carte : le choix qui apparaît décalerait les suivantes, et elles oublieraient leur résultat. */}
        <View>
          {secrets !== null && (
            <>
              <SwitchRow label={DATA_TEXTS.addSecrets} value={isAddingSecrets} onChange={setAddingSecrets} />
              <Outcome sentence={isAddingSecrets ? DATA_TEXTS.secretsWarning : null} />
            </>
          )}
          <CreateBackup secrets={addedSecrets} />
        </View>
        <RestoreBackup hasReminders={hasReminders} onRestored={refresh} />
        <EraseData hasReminders={hasReminders} onErased={refresh} />
      </RowGroup>
    </>
  );
}

const styles = StyleSheet.create({ words: { gap: SPACE[2], paddingVertical: SPACE[4] } });
