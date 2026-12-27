import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { reloadDiary } from '../../companion/use-diary';
import { reloadPersonal } from '../../personal/use-personal';
import { preferences } from '../../preferences/store';
import { loadReminders } from '../../reminders/stored-reminders';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { SectionTitle } from '../../ui/page';
import { RowGroup } from '../../ui/rows';
import { reloadBibleNotes } from '../bible/use-bible-notes';
import { CreateBackup } from './create-backup';
import { EraseData } from './erase-data';
import { DATA_TEXTS, describeBackup } from './my-data-words';
import { RestoreBackup } from './restore-backup';

const hasKeptReminders = () => loadReminders(preferences).settings.reminders.length > 0;

/**
 * « Mes données » : tout reste ici ; se garde dans un fichier, en revient, et s'efface d'ici.
 * @param onReplaced Appelé quand une restauration ou un effacement a changé les réglages d'un coup.
 */
export function MyDataGroup({ onReplaced }: { readonly onReplaced: () => void }) {
  const [hasReminders, setHasReminders] = useState(hasKeptReminders);
  const refresh = () => {
    setHasReminders(hasKeptReminders());
    reloadPersonal();
    reloadBibleNotes();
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
            {describeBackup(hasReminders)}
          </AppText>
        </View>
        <CreateBackup />
        <RestoreBackup hasReminders={hasReminders} onRestored={refresh} />
        <EraseData hasReminders={hasReminders} onErased={refresh} />
      </RowGroup>
    </>
  );
}

const styles = StyleSheet.create({ words: { gap: SPACE[2], paddingVertical: SPACE[4] } });
