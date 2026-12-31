import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import type { Bible } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { say } from '../../ui/brief-notice';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, PageText, ScrollPage, useGoBack } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { MAX_NOTE } from './bible-notes';
import { FULL_MARKS } from './use-bible-notes';

const FAILURE = 'La note n’a pas pu être gardée.';

type NoteEditorProps = {
  /** « Saint Jean 1, 14 ». */
  readonly title: string;
  /** Le passage que la note accompagne. */
  readonly passage: string;
  readonly language?: Bible['language'];
  /** Note déjà écrite ; `null` : aucune. */
  readonly former: string | null;
  /** Vrai : l'app ne prend plus de marque nouvelle. */
  readonly isFull: boolean;
  /** Garde la note ; vide, l'ôte. @returns Faux si le téléphone refuse. */
  readonly keep: (typed: string) => boolean;
};

/** Note du lecteur sur un passage : une page, et non une feuille, pour que le clavier ne la couvre jamais. */
export function NoteEditor({ title, passage, language = 'fr', former, isFull, keep }: NoteEditorProps) {
  const goBack = useGoBack();
  const [text, setText] = useState(former ?? '');
  const [hasFailed, setFailed] = useState(false);
  const isSettled = useRef(false);
  const write = (typed: string) => {
    // « Supprimer » vide le champ : si le téléphone refuse d'écrire, la note ne revient pas en quittant.
    setText(typed);
    isSettled.current = keep(typed);
    if (isSettled.current) goBack();
    else setFailed(true);
  };
  // « Retour », un geste ou un onglet ne perdent pas une note commencée. Vidée, l'ancienne reste.
  const keepUnsaved = useEffectEvent(() => {
    const typed = text.trim();
    if (isSettled.current || typed === '' || typed === former) return;
    say(keep(text) ? 'Note gardée.' : FAILURE);
  });
  useEffect(() => () => keepUnsaved(), []);
  const header = <PageHeader title={title} />;
  if (former === null && isFull) {
    return (
      <ScrollPage bottom="alone" header={header}>
        <PageText>{FULL_MARKS}</PageText>
      </ScrollPage>
    );
  }
  return (
    <KeyboardRoom>
      <ScrollPage bottom="alone" header={header}>
        <AppText type="ui" family={FONT.text} tone="inkSoft" language={language} style={styles.verse}>
          {passage}
        </AppText>
        <NoteField value={text} maxLength={Math.max(MAX_NOTE, former?.length ?? 0)} onChange={setText} />
        {hasFailed && (
          <SpokenStatus isNews sentence={FAILURE} style={styles.verse}>
            <AppText type="ui">{FAILURE}</AppText>
          </SpokenStatus>
        )}
        <View style={styles.buttons}>
          <PillButton
            label="Enregistrer"
            isMain
            isDisabled={text.trim() === ''}
            onPress={() => write(text)}
          />
          {former !== null && <PillButton label="Supprimer" onPress={() => write('')} />}
        </View>
      </ScrollPage>
    </KeyboardRoom>
  );
}

type NoteFieldProps = {
  readonly value: string;
  readonly maxLength: number;
  readonly onChange: (typed: string) => void;
};

function NoteField({ value, maxLength, onChange }: NoteFieldProps) {
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize, lineHeight } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const paint = {
    ...{ fontSize, lineHeight, color: colors.ink, backgroundColor: colors.block },
    borderColor: isFocused ? colors.focus : colors.contour,
  };
  return (
    <TextInput
      autoFocus
      multiline
      accessibilityLabel="Ma note"
      value={value}
      onChangeText={onChange}
      allowFontScaling={false}
      disableFullscreenUI
      importantForAutofill="no"
      keyboardAppearance={name === 'light' ? 'light' : 'dark'}
      maxLength={maxLength}
      selectionColor={colors.focus}
      textAlignVertical="top"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.field, paint]}
    />
  );
}

const styles = StyleSheet.create({
  verse: { paddingHorizontal: SPACE[5], paddingBottom: SPACE[4] },
  field: {
    minHeight: 120,
    marginHorizontal: SPACE[4],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
    fontFamily: FONT.text,
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.medium,
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[3], padding: SPACE[4] },
});
