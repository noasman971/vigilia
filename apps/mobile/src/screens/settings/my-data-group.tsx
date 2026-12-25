import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { SettingsBlock } from './settings-block';

/** Suite d'un effacement : rien n'est dit effacé tant que ce n'est pas fait. */
type Outcome = 'erased' | 'failed';

const OUTCOME_TEXTS: Readonly<Record<Outcome, string>> = {
  erased: 'Vos réglages, vos neuvaines et votre place dans la messe et le chapelet sont effacés.',
  failed: 'L’effacement n’a pas abouti : rien n’a changé. Réessayez.',
};

/** Nomme tout ce que `clearAll` vide : une donnée de plus dans les préférences s'ajoute ici et dans la question. */
const ERASE_LABEL = 'Effacer mes réglages, mes neuvaines et ma place dans la messe et le chapelet';

/** « Mes données » : tout reste ici, et tout s'efface d'ici, après confirmation. */
export function MyDataGroup({ onErased }: { readonly onErased: () => void }) {
  const { clearAll } = useSettings();
  const [isAsking, setAsking] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Montré une fois la feuille partie : dite sous sa fenêtre, la phrase se perdrait.
  const result = useRef<Outcome | null>(null);
  const ask = () => {
    result.current = null;
    setOutcome(null);
    setAsking(true);
  };
  const erase = () => {
    setAsking(false);
    try {
      clearAll();
      onErased();
      result.current = 'erased';
    } catch (error) {
      console.warn('Effacement impossible.', error);
      result.current = 'failed';
    }
  };
  const sentence = outcome === null ? null : OUTCOME_TEXTS[outcome];
  return (
    <>
      <SettingsBlock title="Mes données">
        <View style={styles.data}>
          <AppText type="ui">Tout reste sur ce téléphone.</AppText>
          <Button label={ERASE_LABEL} onPress={ask} style={styles.button} />
          <SpokenStatus sentence={sentence}>
            {sentence !== null && <AppText type="ui">{sentence}</AppText>}
          </SpokenStatus>
        </View>
      </SettingsBlock>
      <BottomSheet
        visible={isAsking}
        title={`${ERASE_LABEL} ?`}
        variant="tall"
        onClose={() => setAsking(false)}
        onClosed={() => setOutcome(result.current)}
      >
        <View style={styles.data}>
          <AppText type="ui">
            Les réglages reviennent à ceux du départ. Les noms saisis au canon, vos neuvaines, votre place
            dans la messe et votre place dans le chapelet sont oubliés. Les textes restent.
          </AppText>
          <Button label="Oui, tout effacer" onPress={erase} style={styles.button} />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  data: { gap: SPACE[3] },
  button: { alignSelf: 'flex-start' },
});
