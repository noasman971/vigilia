import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { eraseDiary } from '../../companion/use-diary';
import { backupPort } from '../../backup/backup-port';
import { removeSharedImages } from '../../device/share-image';
import { useSettings } from '../../preferences/settings-context';
import { withdrawReminders } from '../../reminders/phone-reminders';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { PillButton } from '../../ui/pills';
import { Row } from '../../ui/rows';
import { DATA_TEXTS, describeErased, describeErasure } from './my-data-words';
import { Outcome, useOutcome } from './outcome';

type EraseDataProps = {
  /** Appelé quand les données sont parties. */
  readonly onErased: () => void;
};

/** « Effacer mes données », après confirmation. Rien n'est dit effacé tant que ce n'est pas fait. */
export function EraseData({ onErased }: EraseDataProps) {
  const { clearAll } = useSettings();
  const { sentence, forget, hold, showHeld } = useOutcome();
  const [isAsking, setAsking] = useState(false);
  const ask = () => {
    forget();
    setAsking(true);
  };
  const erase = async () => {
    setAsking(false);
    // Le coffre d'abord : s'il résiste, rien ne change.
    const answer = await eraseDiary(clearAll);
    if (answer === 'unchanged' || answer === 'restLeft') {
      hold(answer === 'unchanged' ? DATA_TEXTS.notErased : DATA_TEXTS.restNotErased);
      return;
    }
    onErased();
    const isSilent = await withdrawReminders();
    try {
      backupPort.removeCopies();
      removeSharedImages();
      if (answer !== 'erased') hold(DATA_TEXTS.erasureUnfinished);
      else hold(isSilent ? describeErased() : DATA_TEXTS.remindersLeft);
    } catch (error) {
      console.warn('Copie temporaire non ôtée.', error);
      hold(DATA_TEXTS.copyLeft);
    }
  };
  return (
    <View>
      <Row title={DATA_TEXTS.erase} onPress={ask} />
      <Outcome sentence={sentence} />
      <BottomSheet
        visible={isAsking}
        title={`${DATA_TEXTS.erase} ?`}
        variant="tall"
        onClose={() => setAsking(false)}
        onClosed={showHeld}
      >
        <View style={styles.line}>
          <AppText type="ui">{describeErasure()}</AppText>
          <PillButton
            label={DATA_TEXTS.eraseAnswer}
            isMain
            onPress={() => void erase()}
            style={styles.button}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: SPACE[4], paddingBottom: SPACE[3] },
  button: { alignSelf: 'flex-start' },
});
