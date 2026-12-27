import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { backupPort } from '../../backup/backup-port';
import { useExamination } from '../../companion/use-texts';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { PillButton } from '../../ui/pills';
import { Row } from '../../ui/rows';
import { DATA_TEXTS, describeErased, describeErasure } from './my-data-words';
import { Outcome, useOutcome } from './outcome';

type EraseDataProps = {
  readonly hasReminders: boolean;
  /** Appelé quand les données sont parties. */
  readonly onErased: () => void;
};

/** « Effacer mes données », après confirmation. Rien n'est dit effacé tant que ce n'est pas fait. */
export function EraseData({ hasReminders, onErased }: EraseDataProps) {
  const { clearAll } = useSettings();
  const { sentence, forget, hold, showHeld } = useOutcome();
  const hasDiary = useExamination() !== null;
  const [isAsking, setAsking] = useState(false);
  const ask = () => {
    forget();
    setAsking(true);
  };
  const erase = () => {
    setAsking(false);
    try {
      clearAll();
    } catch (error) {
      console.warn('Effacement impossible.', error);
      hold(DATA_TEXTS.notErased);
      return;
    }
    onErased();
    try {
      backupPort.removeCopies();
      hold(describeErased(hasReminders, hasDiary));
    } catch (error) {
      console.warn('Copie de sauvegarde non ôtée.', error);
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
          <AppText type="ui">{describeErasure(hasReminders, hasDiary)}</AppText>
          <PillButton label={DATA_TEXTS.eraseAnswer} isMain onPress={erase} style={styles.button} />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: SPACE[4], paddingBottom: SPACE[3] },
  button: { alignSelf: 'flex-start' },
});
