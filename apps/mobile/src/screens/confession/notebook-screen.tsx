import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addNote, MAX_NOTE, NOTE_KINDS, removeNote, toggleNote, type NoteKind } from '../../companion/diary';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useToday } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { CheckLine } from '../../ui/check-line';
import { PAGE_MARGIN, PageHeader, ScrollPage } from '../../ui/page';
import { Chips, PillButton, RoundButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';
import { InputField } from '../me/input-field';
import { writeNoteDate } from './note-date';

const PROMPTS: Readonly<Record<NoteKind, string>> = {
  Résolution: 'Une résolution précise et réalisable',
  'Conseil reçu': 'Ce que le prêtre m’a conseillé',
  Pénitence: 'La pénitence à accomplir',
  Note: 'Ce que je veux garder',
};
const KINDS = NOTE_KINDS.map((kind) => ({ value: kind, label: kind }));

/** « Mon cahier » : résolutions, conseils, pénitences et notes de lecture. */
export function NotebookScreen() {
  const today = useToday();
  const { notebook } = useDiary();
  const [kind, setKind] = useState<NoteKind>('Résolution');
  const [text, setText] = useState('');
  const keep = () => {
    changeDiary((diary) => addNote(diary, { id: `n${Date.now()}`, kind, date: writeNoteDate(today), text }));
    setText('');
  };
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Mon cahier" />}>
      <Chips label="Genre" choices={KINDS} value={kind} onChange={setKind} />
      <View style={styles.field}>
        <InputField label={PROMPTS[kind]} value={text} onChange={setText} maxLength={MAX_NOTE} isMultiline />
      </View>
      <ButtonLine>
        <PillButton
          isMain
          label="Enregistrer"
          isDisabled={text.trim() === ''}
          onPress={keep}
          style={WIDE_BUTTON}
        />
      </ButtonLine>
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
                onPress={() => changeDiary((diary) => toggleNote(diary, note.id))}
                after={
                  <RoundButton
                    icon="close"
                    label="Supprimer la note"
                    onPress={() => changeDiary((diary) => removeNote(diary, note.id))}
                  />
                }
              />
            ))}
          </RowGroup>
        </View>
      )}
    </ScrollPage>
  );
}

const styles = StyleSheet.create({
  field: { paddingHorizontal: PAGE_MARGIN + SPACE[1] },
  notes: { paddingTop: SPACE[6] },
});
