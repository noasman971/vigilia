import Constants from 'expo-constants';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { formatTechnicalDetail } from './technical-detail';

type DetailSheetProps = {
  readonly visible: boolean;
  readonly detail: string | undefined;
  readonly onClose: () => void;
};

const readSystem = () =>
  Platform.OS === 'android'
    ? { systemName: 'Android', systemVersion: Platform.constants.Release }
    : { systemName: 'iOS', systemVersion: Platform.Version };

/** Feuille « Voir le détail » : le texte technique, à copier ou à partager. Rien ne part tout seul. */
export function DetailSheet({ visible, detail, onClose }: DetailSheetProps) {
  const text = formatTechnicalDetail({
    appVersion: Constants.expoConfig?.version,
    ...readSystem(),
    detail,
  });
  // Le partage du téléphone propose aussi de copier. S'il échoue, le texte reste à l'écran.
  const share = () => void Share.share({ message: text }).catch(() => undefined);
  return (
    <BottomSheet visible={visible} title="Détail technique" variant="tall" onClose={onClose}>
      <View style={styles.content}>
        <AppText type="ui">
          Ce texte aide à trouver la panne. Il ne dit rien de vos prières. Gardez le doigt dessus pour le
          copier.
        </AppText>
        <AppText type="small" numerals="lining" selectable>
          {text}
        </AppText>
        <Button label="Partager ce texte" onPress={share} style={styles.share} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACE[4] },
  share: { alignSelf: 'flex-start' },
});
