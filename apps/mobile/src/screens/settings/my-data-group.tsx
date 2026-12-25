import { useState } from 'react';
import { preferences } from '../../preferences/store';
import { loadReminders } from '../../reminders/stored-reminders';
import { AppText } from '../../ui/app-text';
import { CreateBackup } from './create-backup';
import { EraseData } from './erase-data';
import { DATA_TEXTS } from './my-data-words';
import { RestoreBackup } from './restore-backup';
import { SettingsBlock } from './settings-block';

const hasKeptReminders = () => loadReminders(preferences).settings.reminders.length > 0;

/**
 * « Mes données » : tout reste ici ; se garde dans un fichier, en revient, et s'efface d'ici.
 * @param onReplaced Appelé quand une restauration ou un effacement a changé les réglages d'un coup.
 */
export function MyDataGroup({ onReplaced }: { readonly onReplaced: () => void }) {
  const [hasReminders, setHasReminders] = useState(hasKeptReminders);
  const refresh = () => {
    setHasReminders(hasKeptReminders());
    onReplaced();
  };
  return (
    <SettingsBlock title="Mes données">
      <AppText type="ui">{DATA_TEXTS.local}</AppText>
      <CreateBackup hasReminders={hasReminders} />
      <RestoreBackup hasReminders={hasReminders} onRestored={refresh} />
      <EraseData hasReminders={hasReminders} onErased={refresh} />
    </SettingsBlock>
  );
}
