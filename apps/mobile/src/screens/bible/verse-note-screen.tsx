import { useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { say } from '../../ui/brief-notice';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, PageText, ScrollPage, useGoBack } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { readPassage, readVersesParam, type BibleParams } from './bible-address';
import { findNote, listMarkedBibles, MAX_MARKS, MAX_NOTE, writeNote } from './bible-notes';
import { listSamePlaces } from './chapter-match';
import { resolveOpening, type Opening } from './opening';
import { formatReference, joinVerses, pickVerses } from './reference';
import type { ReadVerse, Shelf } from './shelf';
import { changeBibleNotes, FULL_MARKS, useBibleNotes } from './use-bible-notes';
import { useShelf } from './use-shelf';
import { showText } from './verse-runs';

/** Note du lecteur sur des versets : une page, et non une feuille, pour que le clavier ne la couvre jamais. */
export function VerseNoteScreen() {
  const params = useLocalSearchParams<BibleParams>();
  const shelf = useShelf();
  const notes = useBibleNotes();
  const passage = readPassage(params);
  const opening = shelf && passage && resolveOpening(shelf, notes, passage);
  const verses =
    opening === null || !opening.isAsked
      ? []
      : pickVerses(
          opening.reading.readChapter(opening.book.id, opening.chapter),
          readVersesParam(params.versets),
        );
  if (shelf === null || opening === null || verses.length === 0) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Note" />}>
        <PageText>Ce verset n’est dans aucune Bible ouverte.</PageText>
      </ScrollPage>
    );
  }
  return <NoteEditor shelf={shelf} opening={opening} verses={verses} />;
}

type NoteEditorProps = {
  readonly shelf: Shelf;
  readonly opening: Opening;
  readonly verses: readonly ReadVerse[];
};

const FAILURE = 'La note n’a pas pu être gardée.';

function NoteEditor({ shelf, opening, verses }: NoteEditorProps) {
  const goBack = useGoBack();
  const notes = useBibleNotes();
  const { reading, book, chapter } = opening;
  const numbers = verses.map(({ number }) => number);
  const { verses: places } = listSamePlaces(
    shelf,
    reading,
    book.id,
    chapter,
    listMarkedBibles(notes, book.id),
  );
  const former = findNote(notes, places, numbers);
  const [text, setText] = useState(former?.text ?? '');
  const [hasFailed, setFailed] = useState(false);
  const isSettled = useRef(false);
  const { language } = reading.bible;
  const keep = (typed: string) =>
    changeBibleNotes((current) => writeNote(current, places, numbers, typed, Date.now()));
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
    if (isSettled.current || typed === '' || typed === former?.text) return;
    say(keep(text) ? 'Note gardée.' : FAILURE);
  });
  useEffect(() => () => keepUnsaved(), []);
  const header = <PageHeader title={formatReference(book, chapter, numbers)} />;
  if (former === null && notes.marks.length >= MAX_MARKS) {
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
          {showText(joinVerses(verses, reading.readChapter(book.id, chapter)), language)}
        </AppText>
        <NoteField value={text} maxLength={Math.max(MAX_NOTE, former?.text.length ?? 0)} onChange={setText} />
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
