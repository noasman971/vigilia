import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useContentState } from '../../content/content-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PageHeader, ScrollPage } from '../../ui/page';
import { Segments, type Choice } from '../../ui/segments';
import { describePsalmLink } from './bible-address';
import type { BibleMark } from './bible-notes';
import { formatReference, pickVerses, readPsalm, type PsalmVerse } from './psalter';
import { useBibleNotes } from './use-bible-notes';
import { VerseEntry } from './verse-entry';

type Filter = 'all' | BibleMark['kind'];

const FILTERS: readonly Choice<Filter>[] = [
  { value: 'all', label: 'Tout' },
  { value: 'highlight', label: 'Surlignés' },
  { value: 'bookmark', label: 'Signets' },
  { value: 'note', label: 'Notes' },
];

const listLines = (mark: BibleMark): readonly number[] =>
  mark.kind === 'highlight' ? [mark.line] : mark.kind === 'note' ? mark.lines : [];

/** « Mes versets » : surlignés, signets et notes, du plus récent au plus ancien. */
export function KeptVersesScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const { state } = useContentState();
  const { marks } = useBibleNotes();
  const texts = state.status === 'ready' ? state.content.texts : null;
  const shown = marks.filter(({ kind }) => filter === 'all' || kind === filter);
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Mes versets" />}>
      <View style={styles.filters}>
        <Segments label="Montrer" value={filter} choices={FILTERS} onChange={setFilter} isCompact />
      </View>
      {shown.length === 0 && <Empty />}
      {texts !== null &&
        shown.map((mark) => (
          <KeptMark
            key={mark.id}
            mark={mark}
            verses={pickVerses(readPsalm(texts, mark.psalm), listLines(mark))}
          />
        ))}
    </ScrollPage>
  );
}

type KeptMarkProps = { readonly mark: BibleMark; readonly verses: readonly PsalmVerse[] };

function KeptMark({ mark, verses }: KeptMarkProps) {
  const router = useRouter();
  const numbers = verses.map(({ number }) => number);
  const open = () => router.dismissTo(describePsalmLink(mark.psalm, numbers[0] ?? null));
  const reference = formatReference(mark.psalm, numbers);
  if (mark.kind === 'bookmark')
    return <VerseEntry reference={reference} text="Psaume entier" onPress={open} />;
  return (
    <VerseEntry
      reference={reference}
      words={[{ text: verses.map(({ text }) => text).join(' '), isMatch: false }]}
      color={mark.kind === 'highlight' ? mark.color : undefined}
      note={mark.kind === 'note' ? mark.text : undefined}
      onPress={open}
    />
  );
}

function Empty() {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.empty, { borderColor: colors.hairline }]}>
      <AppText type="ui" family={FONT.text} tone="inkSoft">
        Rien ici pour le moment. En lisant la Bible, touchez un verset.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { paddingHorizontal: SPACE[4], paddingBottom: SPACE[4] },
  empty: {
    marginHorizontal: SPACE[4],
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[4],
    borderWidth: STROKE.contour,
    borderStyle: 'dashed',
    borderRadius: RADIUS.card,
  },
});
