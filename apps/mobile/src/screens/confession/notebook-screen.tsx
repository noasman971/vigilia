import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  addNote,
  markNote,
  MAX_NOTE,
  MAX_NOTES,
  NOTE_KINDS,
  removeNote,
  type NotebookNote,
  type NoteKind,
} from '../../companion/diary';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useToday } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { CheckLine } from '../../ui/check-line';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage } from '../../ui/page';
import { Chips, PillButton, RoundButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';
import { InputField } from '../me/input-field';
import { DiaryNotice } from './diary-notice';
import { shortenWords } from './fault-words';
import { writeNoteDate } from './note-date';

const PROMPTS: Readonly<Record<NoteKind, string>> = {
  Résolution: 'Une résolution précise et réalisable',
  'Conseil reçu': 'Ce que le prêtre m’a conseillé',
  Pénitence: 'La pénitence à accomplir',
  Note: 'Ce que je veux garder',
};
const FULL = `Votre cahier est plein : ${MAX_NOTES} notes. Supprimez-en une pour en écrire une autre.`;
const KINDS = NOTE_KINDS.map((kind) => ({ value: kind, label: kind }));

/** « Mon cahier » : résolutions, conseils, pénitences et notes de lecture. */
export function NotebookScreen() {
  const today = useToday();
  const { notebook } = useDiary();
  const [kind, setKind] = useState<NoteKind>('Résolution');
  const [text, setText] = useState('');
  const isFull = notebook.length >= MAX_NOTES;
  const keep = () => {
    const note = { id: `n${Date.now()}`, kind, date: writeNoteDate(today), text };
    // Refusée, la note reste dans son champ.
    if (changeDiary((diary) => addNote(diary, note))) setText('');
  };
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Mon cahier" />}>
      <DiaryNotice />
      <Chips label="Genre" choices={KINDS} value={kind} onChange={setKind} />
      <View style={styles.field}>
        <InputField
          label={PROMPTS[kind]}
          value={text}
          onChange={setText}
          maxLength={MAX_NOTE}
          isMultiline
          isSecret
        />
      </View>
      <ButtonLine>
        <PillButton
          isMain
          label="Enregistrer"
          isDisabled={text.trim() === '' || isFull}
          onPress={keep}
          style={WIDE_BUTTON}
        />
      </ButtonLine>
      {isFull && (
        <View style={styles.full}>
          <PageText isSoft>{FULL}</PageText>
        </View>
      )}
      <Notes notebook={notebook} />
    </ScrollPage>
  );
}

/** Les notes : une case pour ce qui est tenu, une croix pour supprimer, après un second accord. */
function Notes({ notebook }: { readonly notebook: readonly NotebookNote[] }) {
  // La note reste écrite dans la feuille pendant qu'elle se referme.
  const [asked, setAsked] = useState<NotebookNote | null>(null);
  const [isAsking, setAsking] = useState(false);
  const askToRemove = (note: NotebookNote) => {
    setAsked(note);
    setAsking(true);
  };
  const close = () => setAsking(false);
  const remove = ({ id }: NotebookNote) => {
    if (changeDiary((diary) => removeNote(diary, id))) close();
  };
  return (
    <>
      {notebook.length > 0 && (
        <View style={styles.notes}>
          <RowGroup>
            {notebook.map((note) => (
              <CheckLine
                key={note.id}
                label={note.text}
                text={`${note.kind}, ${note.date}`}
                isTextFirst
                isChecked={note.isDone}
                onPress={() => changeDiary((diary) => markNote(diary, note.id, !note.isDone))}
                after={
                  <RoundButton
                    icon="close"
                    label={`Supprimer la note : ${shortenWords(note.text)}`}
                    onPress={() => askToRemove(note)}
                  />
                }
              />
            ))}
          </RowGroup>
        </View>
      )}
      <BottomSheet visible={isAsking} title="Supprimer cette note ?" variant="tall" onClose={close}>
        {asked !== null && (
          <>
            <AppText type="ui" family={FONT.text}>
              {asked.text}
            </AppText>
            <View style={styles.buttons}>
              <PillButton label="Annuler" onPress={close} style={WIDE_BUTTON} />
              <PillButton isMain label="Supprimer" onPress={() => remove(asked)} style={WIDE_BUTTON} />
            </View>
          </>
        )}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  field: { paddingHorizontal: PAGE_MARGIN + SPACE[1] },
  full: { paddingTop: SPACE[3] },
  notes: { paddingTop: SPACE[6] },
  buttons: { flexDirection: 'row', gap: SPACE[3], paddingTop: SPACE[4] },
});
