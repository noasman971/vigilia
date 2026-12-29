import { useState } from 'react';
import { View } from 'react-native';
import { formatBackup, nameBackupFile } from '../../backup/backup-file';
import { backupPort } from '../../backup/backup-port';
import { collectBackup } from '../../backup/collect-backup';
import type { DiarySecrets } from '../../companion/diary-secrets';
import { todayInPhoneTimeZone } from '../../liturgy/day-view';
import type { AppSettings } from '../../preferences/settings';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import { useAppTheme } from '../../theme/app-theme';
import { STROKE } from '../../theme/tokens';
import { Row } from '../../ui/rows';
import { DATA_TEXTS } from './my-data-words';
import { Outcome, useOutcome } from './outcome';
import { useTakeFormerNotes } from './use-take-former-notes';

/** Nom et contenu du fichier. */
function writeBackup(settings: AppSettings, secrets: DiarySecrets | null): [name: string, text: string] {
  const today = todayInPhoneTimeZone(new Date());
  return [nameBackupFile(today), formatBackup(collectBackup(preferences, settings, secrets), today)];
}

/**
 * « Créer une sauvegarde ». Sur Android, le fichier va dans un dossier choisi, et l'app le dit ; l'envoyer à une autre
 * app vient en second. La feuille de partage, seul chemin sur iOS, ne dit pas si la personne a gardé le fichier : l'app
 * n'affirme alors rien. Ce que le fichier contient se lit au-dessus (`MyDataGroup`).
 * @param secrets Examen, cahier et date de confession, si la personne les veut dans le fichier.
 */
export function CreateBackup({ secrets }: { readonly secrets: DiarySecrets | null }) {
  const { colors } = useAppTheme();
  const { settings } = useSettings();
  const takeFormerNotes = useTakeFormerNotes();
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
  const write = () => {
    takeFormerNotes();
    return writeBackup(settings, secrets);
  };
  const save = () => attempt(async () => backupPort.save(...write()), DATA_TEXTS.notSaved);
  const send = () =>
    attempt(async () => {
      await backupPort.share(...write());
      return false;
    }, DATA_TEXTS.notCreated);
  return (
    <View>
      <Row title={DATA_TEXTS.create} onPress={backupPort.canSave ? save : send} />
      {backupPort.canSave && (
        <View style={{ borderTopWidth: STROKE.hair, borderColor: colors.hairline }}>
          <Row title={DATA_TEXTS.send} onPress={send} />
        </View>
      )}
      <Outcome sentence={sentence} />
    </View>
  );
}
