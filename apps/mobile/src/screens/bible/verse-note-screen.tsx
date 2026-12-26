import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useContentState } from '../../content/content-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, PageText, ScrollPage, useGoBack } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { readLinesParam, readPsalmParam } from './bible-address';
import { findNote, MAX_NOTE, writeNote } from './bible-notes';
import { formatReference, pickVerses, readPsalm, type PsalmVerse } from './psalter';
import { changeBibleNotes, useBibleNotes } from './use-bible-notes';

type NoteParams = { psaume?: string | string[]; lignes?: string | string[] };

/** Note du lecteur sur des versets : une page, et non une feuille, pour que le clavier ne la couvre jamais. */
export function VerseNoteScreen() {
  const params = useLocalSearchParams<NoteParams>();
  const { state } = useContentState();
  const psalm = readPsalmParam(params.psaume);
  const verses =
    psalm === null || state.status !== 'ready'
      ? []
      : pickVerses(readPsalm(state.content.texts, psalm), readLinesParam(params.lignes));
  if (psalm === null || verses.length === 0) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Note" />}>
        <PageText>Ce verset n’existe pas.</PageText>
      </ScrollPage>
    );
  }
  return <NoteEditor psalm={psalm} verses={verses} />;
}

type NoteEditorProps = { readonly psalm: number; readonly verses: readonly PsalmVerse[] };

function NoteEditor({ psalm, verses }: NoteEditorProps) {
  const goBack = useGoBack();
  const lines = verses.map(({ line }) => line);
  const former = findNote(useBibleNotes(), psalm, lines);
  const [text, setText] = useState(former?.text ?? '');
  const [hasFailed, setFailed] = useState(false);
  const reference = formatReference(
    psalm,
    verses.map(({ number }) => number),
  );
  const write = (typed: string) => {
    const isKept = changeBibleNotes((notes) => writeNote(notes, psalm, lines, typed, Date.now()));
    if (isKept) goBack();
    else setFailed(true);
  };
  return (
    <KeyboardRoom>
      <ScrollPage bottom="alone" header={<PageHeader title={reference} />}>
        <AppText type="ui" family={FONT.text} tone="inkSoft" language="la" style={styles.verse}>
          {verses.map((verse) => verse.text).join(' ')}
        </AppText>
        <NoteField value={text} onChange={setText} />
        {hasFailed && (
          <SpokenStatus isNews sentence="La note n’a pas pu être gardée." style={styles.verse}>
            <AppText type="ui">La note n’a pas pu être gardée.</AppText>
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

type NoteFieldProps = { readonly value: string; readonly onChange: (typed: string) => void };

function NoteField({ value, onChange }: NoteFieldProps) {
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
      maxLength={MAX_NOTE}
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
