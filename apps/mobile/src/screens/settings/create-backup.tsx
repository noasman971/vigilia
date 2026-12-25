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
import { Button, LinkButton } from '../../ui/button';
import { DATA_TEXTS, describeBackup } from './my-data-words';
import { Outcome, useOutcome } from './outcome';

/** Nom et contenu du fichier. */
function writeBackup(settings: AppSettings): [name: string, text: string] {
  const today = todayInPhoneTimeZone(new Date());
  return [nameBackupFile(today), formatBackup(collectBackup(preferences, settings), today)];
}

/**
 * « Créer une sauvegarde » : dit d'abord ce que le fichier contient, et qu'il n'est pas protégé. Sur Android, il va dans
 * un dossier choisi, et l'app le dit ; l'envoyer à une autre app vient en second. La feuille de partage, seul chemin sur
 * iOS, ne dit pas si la personne a gardé le fichier : l'app n'affirme alors rien.
 */
export function CreateBackup({ hasReminders }: { readonly hasReminders: boolean }) {
  const { settings } = useSettings();
  const { sentence, show, forget } = useOutcome();
  const [isBusy, setBusy] = useState(false);
  /** `run` rend vrai si le fichier est gardé à coup sûr. */
  const attempt = async (run: () => Promise<boolean>, failure: string) => {
    // Un second appui pendant une feuille du téléphone la ferait échouer.
    if (isBusy) return;
    setBusy(true);
    forget();
    try {
      if (await run()) show(DATA_TEXTS.saved);
    } catch (error) {
      console.warn('Sauvegarde non créée.', error);
      show(failure);
    }
    setBusy(false);
  };
  const save = () => attempt(() => backupPort.save(...writeBackup(settings)), DATA_TEXTS.notSaved);
  const send = () =>
    attempt(async () => {
      await backupPort.share(...writeBackup(settings));
      return false;
    }, DATA_TEXTS.notCreated);
  return (
    <View style={styles.line}>
      <AppText type="ui">{describeBackup(hasReminders)}</AppText>
      <Button label={DATA_TEXTS.create} onPress={backupPort.canSave ? save : send} style={styles.button} />
      {backupPort.canSave && <LinkButton label={DATA_TEXTS.send} onPress={send} style={styles.button} />}
      <Outcome sentence={sentence} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: SPACE[3] },
  button: { alignSelf: 'flex-start' },
});
