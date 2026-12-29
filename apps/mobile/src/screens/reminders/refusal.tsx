import { Linking, StyleSheet } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { SPACE } from '../../theme/tokens';
import { say } from '../../ui/brief-notice';
import { PageText } from '../../ui/page';
import { PillButton } from '../../ui/pills';

const REFUSAL = 'Votre téléphone n’autorise pas les rappels de l’app.';
export const NOT_KEPT = 'Votre téléphone n’a pas pu garder ce choix. Refaites-le plus tard.';
const NOTICE_MS = 6000;

/** Dit un choix que le téléphone n'a pas gardé : le rappel reviendrait à l'ancien au lancement suivant. */
export function sayNotKept(isKept: boolean): void {
  if (!isKept) say(NOT_KEPT, NOTICE_MS);
}

/** Un rappel est allumé, et le téléphone le tait : le dire, et mener à ses réglages. */
export function Refusal({ isRefused }: { readonly isRefused: boolean }) {
  return (
    <>
      <SpokenStatus sentence={isRefused ? REFUSAL : null} isNews style={isRefused && styles.words}>
        {isRefused && <PageText>{REFUSAL}</PageText>}
      </SpokenStatus>
      {isRefused && (
        <PillButton
          label="Ouvrir les réglages du téléphone"
          onPress={() => void Linking.openSettings()}
          style={styles.button}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  words: { paddingTop: SPACE[5] },
  button: { alignSelf: 'flex-start', marginHorizontal: SPACE[5], marginTop: SPACE[3] },
});
