import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatBackup, nameBackupFile } from '../../backup/backup-file';
import { backupPort } from '../../backup/backup-port';
import { collectBackup } from '../../backup/collect-backup';
import { todayInPhoneTimeZone } from '../../liturgy/day-view';
import type { AppSettings } from '../../preferences/settings';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Button } from '../../ui/button';
import { DATA_TEXTS, describeBackup } from './my-data-words';
import { Outcome, useOutcome } from './outcome';

/** Écrit le fichier et ouvre la feuille de partage. */
async function shareBackup(settings: AppSettings): Promise<void> {
  const today = todayInPhoneTimeZone(new Date());
  const text = formatBackup(collectBackup(preferences, settings), today);
  await backupPort.share(nameBackupFile(today), text);
}

/**
 * « Créer une sauvegarde » : dit d'abord ce que le fichier contient, et qu'il n'est pas protégé. Le téléphone ne dit pas
 * si la personne l'a gardé : l'app n'affirme rien.
 */
export function CreateBackup({ hasReminders }: { readonly hasReminders: boolean }) {
  const { settings } = useSettings();
  const { sentence, show, forget } = useOutcome();
  const [isSharing, setSharing] = useState(false);
  const create = async () => {
    // Un second appui pendant la feuille du téléphone la ferait échouer.
    if (isSharing) return;
    setSharing(true);
    forget();
    try {
      await shareBackup(settings);
    } catch (error) {
      console.warn('Sauvegarde non créée.', error);
      show(DATA_TEXTS.notCreated);
    }
    setSharing(false);
  };
  return (
    <View style={styles.line}>
      <AppText type="ui">{describeBackup(hasReminders)}</AppText>
      <Button label={DATA_TEXTS.create} onPress={create} style={styles.button} />
      <Outcome sentence={sentence} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: SPACE[3] },
  button: { alignSelf: 'flex-start' },
});
