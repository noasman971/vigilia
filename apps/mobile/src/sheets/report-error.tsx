import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../accessibility/spoken-status';
import { SPACE } from '../theme/tokens';
import { AppText } from '../ui/app-text';
import { Button } from '../ui/button';

/** Réponse de l'app tant que le propriétaire n'a pas choisi d'adresse. */
export const NO_REPORT_ADDRESS = 'L’adresse reste à choisir.';

/** Bouton « Signaler une erreur » d'une feuille : tant qu'aucune adresse n'est choisie, le bouton le dit et n'ouvre rien. */
export function ReportError() {
  const [isAsked, setAsked] = useState(false);
  return (
    <View style={styles.report}>
      <Button label="Signaler une erreur" onPress={() => setAsked(true)} style={styles.button} />
      <SpokenStatus sentence={isAsked ? NO_REPORT_ADDRESS : null}>
        {isAsked && <AppText type="ui">{NO_REPORT_ADDRESS}</AppText>}
      </SpokenStatus>
    </View>
  );
}

const styles = StyleSheet.create({
  report: { gap: SPACE[2], marginTop: SPACE[1] },
  button: { alignSelf: 'flex-start' },
});
