import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { removeIntention, setIntentionGranted, type Intention } from '../../personal/personal';
import { changePersonal, usePersonal } from '../../personal/use-personal';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Icon } from '../../ui/icon';
import { PictureBand } from '../../ui/picture-cards';
import { PillButton, RoundButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { INTENTION_QUESTION, IntentionForm } from './intention-form';

/** « Mes intentions » : en confier une, noter qu'elle est exaucée, l'ôter. */
export function Intentions() {
  const azure = useSectionGround('azure');
  const { intentions } = usePersonal();
  const [isWriting, setWriting] = useState(false);
  // L'intention reste écrite dans la feuille pendant qu'elle se referme.
  const [asked, setAsked] = useState<Intention | null>(null);
  const [isAsking, setAsking] = useState(false);
  const askToRemove = (intention: Intention) => {
    setAsked(intention);
    setAsking(true);
  };
  const remove = ({ id }: Intention) => {
    setAsking(false);
    changePersonal((personal) => removeIntention(personal, id));
  };
  return (
    <View style={styles.section}>
      <PictureBand
        gravure="f-immaculee"
        focus={[50, 20]}
        ground={azure}
        title="Confier une intention"
        text={INTENTION_QUESTION}
        onPress={() => setWriting(true)}
      />
      {intentions.length > 0 && (
        <RowGroup>
          {intentions.map((intention) => (
            <IntentionRow key={intention.id} intention={intention} onRemove={() => askToRemove(intention)} />
          ))}
        </RowGroup>
      )}
      <IntentionForm visible={isWriting} onClose={() => setWriting(false)} />
      <BottomSheet
        visible={isAsking}
        title="Supprimer cette intention ?"
        variant="tall"
        onClose={() => setAsking(false)}
      >
        {asked !== null && (
          <View style={styles.question}>
            <AppText type="ui" family={FONT.text}>
              {asked.text}
            </AppText>
            <PillButton label="Oui, supprimer" isMain onPress={() => remove(asked)} style={styles.start} />
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

type IntentionRowProps = { readonly intention: Intention; readonly onRemove: () => void };

/** Une intention : la case « Exaucée », ses mots, et de quoi la supprimer. */
function IntentionRow({ intention: { id, text, isGranted }, onRemove }: IntentionRowProps) {
  const { colors } = useAppTheme();
  const paint = isGranted
    ? { backgroundColor: colors.rubric, borderColor: colors.rubric }
    : { borderColor: colors.contour };
  return (
    <View style={styles.row}>
      <Touchable
        accessibilityRole="checkbox"
        accessibilityLabel={`Exaucée : ${text}`}
        accessibilityState={{ checked: isGranted }}
        onPress={() => changePersonal((personal) => setIntentionGranted(personal, id, !isGranted))}
        style={styles.check}
      >
        <View style={[styles.box, paint]}>
          {isGranted && <Icon name="check" size={18} color={colors.background} />}
        </View>
      </Touchable>
      <View style={styles.words}>
        <AppText type="ui" family={FONT.text}>
          {text}
        </AppText>
        {isGranted && (
          <AppText type="small" family={FONT.text} tone="inkSoft">
            Exaucée, Deo gratias
          </AppText>
        )}
      </View>
      <RoundButton
        icon="close"
        label={`Supprimer l’intention : ${text}`}
        color={colors.inkSoft}
        onPress={onRemove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACE[3] },
  question: { gap: SPACE[4], paddingBottom: SPACE[3] },
  start: { alignSelf: 'flex-start' },
  // La case et le bouton ont leur zone de 48 dp ; leurs dessins, eux, s'alignent sur les bords de la carte.
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 62, marginHorizontal: -SPACE[3] },
  check: { width: 48, alignItems: 'center' },
  box: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: STROKE.contour,
    borderRadius: SPACE[1],
  },
  words: { flex: 1, paddingVertical: SPACE[3] },
});
