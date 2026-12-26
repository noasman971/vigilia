import { useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { addIntention, MAX_INTENTION, removeIntention } from '../../personal/personal';
import { changePersonal } from '../../personal/use-personal';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { PillButton, RoundButton } from '../../ui/pills';
import { InputField } from './input-field';

export const INTENTION_QUESTION = 'Pour qui, ou pour quoi, voulez-vous prier ?';
const NOT_KEPT = 'L’intention n’a pas pu être gardée.';

type IntentionFormProps = { readonly visible: boolean; readonly onClose: () => void };

/**
 * « Une intention » : un champ et « Confier ». Une feuille de toute la hauteur, le champ en haut : dans une feuille du bas,
 * le clavier le couvrirait (sous Android, une fenêtre `Modal` bord à bord ne se réduit pas).
 */
export function IntentionForm({ visible, onClose }: IntentionFormProps) {
  const { colors, duration } = useAppTheme();
  const { top, bottom } = useSafeAreaInsets();
  const field = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  /** Clé d'un essai que le téléphone n'a pas gardé : le suivant le remplace, au lieu de le doubler. */
  const [failedId, setFailedId] = useState<string | null>(null);
  const confide = () => {
    const id = failedId ?? `i${Date.now()}`;
    const isKept = changePersonal((personal) => addIntention(removeIntention(personal, id), id, text));
    setFailedId(isKept ? null : id);
    if (!isKept) return;
    setText('');
    onClose();
  };
  return (
    <Modal
      visible={visible}
      transparent
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right']}
      animationType={duration.medium === 0 ? 'none' : 'slide'}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={() => field.current?.focus()}
    >
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={[styles.sheet, { paddingTop: top, backgroundColor: colors.background }]}
      >
        <View style={styles.header}>
          <AppText type="block" heading style={styles.title}>
            Une intention
          </AppText>
          <RoundButton icon="close" label="Fermer" onPress={onClose} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: bottom + SPACE[6] }]}
        >
          <InputField
            ref={field}
            label={INTENTION_QUESTION}
            value={text}
            onChange={setText}
            maxLength={MAX_INTENTION}
            isMultiline
          />
          {failedId !== null && (
            <SpokenStatus isNews sentence={NOT_KEPT}>
              <AppText type="ui">{NOT_KEPT}</AppText>
            </SpokenStatus>
          )}
          <PillButton label="Confier" isMain isDisabled={text.trim() === ''} onPress={confide} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: SPACE[5],
    paddingRight: SPACE[2],
    paddingVertical: SPACE[2],
  },
  title: { flexGrow: 1, flexShrink: 1 },
  content: { gap: SPACE[4], paddingHorizontal: SPACE[5] },
});
