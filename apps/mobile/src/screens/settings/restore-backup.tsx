import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BackupReading } from '../../backup/backup-file';
import { backupPort } from '../../backup/backup-port';
import { readPickedBackup } from '../../backup/read-picked-backup';
import { restoreBackup } from '../../backup/restore-backup';
import type { DiarySecrets } from '../../companion/diary-secrets';
import { isDiaryClosed } from '../../companion/diary-store';
import { changeDiary, useDiaryTrouble } from '../../companion/use-diary';
import type { Novena } from '../../devotions/novena';
import { readNovenas } from '../../devotions/stored-novenas';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import { resumeReminders } from '../../reminders/phone-reminders';
import { listPrayerReminders } from '../../reminders/prayer-reminders';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { PillButton } from '../../ui/pills';
import { Row } from '../../ui/rows';
import { useMinute } from '../churches/use-churches';
import {
  DATA_TEXTS,
  describeBackupDay,
  describeLeftAside,
  describeRefusal,
  describeReplacement,
  describeSecretsLeft,
  describeUntouched,
} from './my-data-words';
import { Outcome, useOutcome } from './outcome';
import { useTakeFormerNotes } from './use-take-former-notes';

type ReadyBackup = Extract<BackupReading<Novena>, { readonly kind: 'ready' }>;

/**
 * Remet l'examen, le cahier et la date de confession dans le coffre, à la place de ceux du téléphone. Le coffre répond plus
 * tard : `DiaryKeeper` dit s'il ne les garde pas.
 */
const restoreSecrets = (secrets: DiarySecrets): boolean => changeDiary((diary) => ({ ...diary, ...secrets }));

/** Vrai si un rappel du fichier sonnera : prière ou confession allumée, neuvaine qui n'est pas finie. */
const bringsReminders = ({ reminders, novenas, diary }: ReadyBackup['content'], now: Date): boolean =>
  listPrayerReminders(reminders, novenas, now).length > 0 || diary?.reminder.isOn === true;

type RestoreBackupProps = {
  /** Appelé après une restauration réussie : réglages, rappels et neuvaines ne sont plus les mêmes. */
  readonly onRestored: () => void;
};

/** « Restaurer une sauvegarde » : choisir un fichier, lire ce qu'il remplace, confirmer. Refusé, il ne change rien. */
export function RestoreBackup({ onRestored }: RestoreBackupProps) {
  const { reloadSettings } = useSettings();
  const takeFormerNotes = useTakeFormerNotes();
  const isClosed = isDiaryClosed(useDiaryTrouble());
  const { sentence, show, forget, hold, showHeld } = useOutcome();
  const [backup, setBackup] = useState<ReadyBackup | null>(null);
  const [isAsking, setAsking] = useState(false);
  const choose = async () => {
    forget();
    try {
      const file = await backupPort.pick();
      const reading = file === null ? null : await readPickedBackup(file, readNovenas);
      if (reading?.kind === 'refused') show(describeRefusal(reading.reason));
      if (reading?.kind === 'ready') {
        setBackup(reading);
        setAsking(true);
      }
    } catch (error) {
      console.warn('Fichier non lu.', error);
      show(DATA_TEXTS.notOpened);
    }
  };
  const restore = ({ content }: ReadyBackup) => {
    setAsking(false);
    try {
      // D'abord : reprises après, d'anciennes marques se mêleraient à celles du fichier.
      takeFormerNotes();
      restoreBackup(content, preferences);
    } catch (error) {
      console.warn('Restauration impossible.', error);
      hold(DATA_TEXTS.notRestored);
      return;
    }
    reloadSettings();
    onRestored();
    const { confession, diary } = content;
    void resumeReminders(diary?.reminder.isOn === true);
    const isWhole = confession === null || (!isClosed && restoreSecrets(confession));
    hold(isWhole ? DATA_TEXTS.restored : DATA_TEXTS.restoredWithoutSecrets);
  };
  return (
    <View>
      <Row title={DATA_TEXTS.restore} onPress={choose} />
      <Outcome sentence={sentence} />
      <BottomSheet
        visible={isAsking}
        title={DATA_TEXTS.restoreTitle}
        variant="tall"
        onClose={() => setAsking(false)}
        onClosed={showHeld}
      >
        {backup !== null && (
          <View style={styles.line}>
            <BackupSummary backup={backup} />
            <PillButton
              label={DATA_TEXTS.restoreAnswer}
              isMain
              onPress={() => restore(backup)}
              style={styles.button}
            />
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

/** Ce qu'il faut savoir avant de confirmer : le jour du fichier, ce qui se perd, ce qui n'a pas pu se lire. */
function BackupSummary({ backup }: { readonly backup: ReadyBackup }) {
  const { createdOn, content, leftAside } = backup;
  const now = useMinute();
  const parts = {
    hasPersonal: content.personal !== null,
    hasBibleNotes: content.bibleNotes !== null,
    hasDiary: content.diary !== null,
    hasSecrets: content.confession !== null,
  };
  const sentences = [
    createdOn === null ? null : describeBackupDay(createdOn),
    describeReplacement(parts),
    describeUntouched(parts),
    describeSecretsLeft(parts),
    bringsReminders(content, now) ? DATA_TEXTS.bringsReminders : null,
    describeLeftAside(leftAside),
  ];
  return sentences.map(
    (sentence) =>
      sentence !== null && (
        <AppText key={sentence} type="ui">
          {sentence}
        </AppText>
      ),
  );
}

const styles = StyleSheet.create({
  line: { gap: SPACE[4], paddingBottom: SPACE[3] },
  button: { alignSelf: 'flex-start' },
});
