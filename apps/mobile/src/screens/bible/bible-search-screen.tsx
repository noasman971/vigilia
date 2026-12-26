import type { TextLookup } from '@vigilia/content-reader';
import { useRouter } from 'expo-router';
import { useDeferredValue, useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useContentState } from '../../content/content-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { describePsalmLink } from './bible-address';
import { formatReference, namePsalm, readPsalm } from './psalter';
import {
  indexPsalter,
  markWords,
  parsePsalmRequest,
  readSearchedWords,
  searchPsalter,
  type PsalterIndex,
  type VerseHit,
} from './search-psalter';
import { VerseEntry } from './verse-entry';

const MAX_LENGTH = 120;
/** Versets montrés au plus ; le compte, lui, est entier. */
const MAX_SHOWN = 40;
/** Psaumes proposés avant de chercher. */
const FIRST_PSALMS = [22, 50, 90, 118, 129] as const;

/** Recherche dans la Bible : un numéro de psaume, ou des mots latins. Rien n'est gardé. */
export function BibleSearchScreen() {
  const router = useRouter();
  const { state } = useContentState();
  const texts = state.status === 'ready' ? state.content.texts : null;
  const [typed, setTyped] = useState('');
  const searched = useDeferredValue(typed);
  // Revient à l'onglet : l'empiler une seconde fois garderait deux psautiers.
  const open = (psalm: number, verse: number | null) => router.dismissTo(describePsalmLink(psalm, verse));
  return (
    <KeyboardRoom>
      <ScrollPage
        bottom="alone"
        header={
          <>
            <PageHeader title="Chercher dans la Bible" />
            <SearchField value={typed} onChange={setTyped} />
          </>
        }
      >
        {texts !== null && <Answer texts={texts} typed={searched} onOpen={open} />}
      </ScrollPage>
    </KeyboardRoom>
  );
}

type SearchFieldProps = { readonly value: string; readonly onChange: (typed: string) => void };

function SearchField({ value, onChange }: SearchFieldProps) {
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const frame = { backgroundColor: colors.block, borderColor: isFocused ? colors.focus : colors.block };
  return (
    <View style={[styles.field, frame]}>
      <Icon name="search" size={21} color={colors.inkSoft} />
      <TextInput
        autoFocus
        accessibilityLabel="Chercher dans la Bible"
        value={value}
        onChangeText={onChange}
        placeholder="Un mot latin, ou psaume 50, 3"
        placeholderTextColor={colors.inkSoft}
        allowFontScaling={false}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        disableFullscreenUI
        enterKeyHint="search"
        importantForAutofill="no"
        keyboardAppearance={name === 'light' ? 'light' : 'dark'}
        maxLength={MAX_LENGTH}
        selectionColor={colors.focus}
        spellCheck={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { fontSize, color: colors.ink }]}
      />
    </View>
  );
}

type AnswerProps = {
  readonly texts: TextLookup;
  readonly typed: string;
  readonly onOpen: (psalm: number, verse: number | null) => void;
};

/** Ce que la recherche répond : quelques psaumes, un psaume demandé par son numéro, ou des versets. */
function Answer({ texts, typed, onOpen }: AnswerProps) {
  const index = usePsalterIndex(texts);
  const request = parsePsalmRequest(typed);
  if (request !== null) {
    const { psalm, verse } = request;
    return (
      <RowGroup>
        <Row
          title={`Ouvrir ${formatReference(psalm, verse === null ? [] : [verse])}`}
          onPress={() => onOpen(psalm, verse)}
        />
      </RowGroup>
    );
  }
  const words = readSearchedWords(typed);
  if (words.length === 0) return <FirstPsalms texts={texts} onOpen={onOpen} />;
  if (index === null) return null;
  return <Hits texts={texts} words={words} hits={searchPsalter(index, words)} onOpen={onOpen} />;
}

/** Index du psautier, lu après le premier rendu : le champ et son clavier arrivent d'abord. */
function usePsalterIndex(texts: TextLookup): PsalterIndex | null {
  const [index, setIndex] = useState<PsalterIndex | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setIndex(indexPsalter(texts)), 0);
    return () => clearTimeout(timer);
  }, [texts]);
  return index;
}

function FirstPsalms({ texts, onOpen }: Omit<AnswerProps, 'typed'>) {
  return (
    <>
      <SectionTitle>Passages</SectionTitle>
      <RowGroup>
        {FIRST_PSALMS.map((psalm) => (
          <Row
            key={psalm}
            title={namePsalm(psalm)}
            text={readPsalm(texts, psalm)[0]?.text}
            textLanguage="la"
            onPress={() => onOpen(psalm, null)}
          />
        ))}
      </RowGroup>
    </>
  );
}

type HitsProps = Omit<AnswerProps, 'typed'> & {
  readonly words: readonly string[];
  readonly hits: readonly VerseHit[];
};

const countVerses = (count: number): string =>
  count === 0 ? 'Aucun verset' : count === 1 ? '1 verset' : `${count} versets`;

function Hits({ texts, words, hits, onOpen }: HitsProps) {
  const count = countVerses(hits.length);
  return (
    <>
      <View style={styles.count}>
        <SpokenStatus sentence={count}>
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {count}
          </AppText>
        </SpokenStatus>
      </View>
      {hits.slice(0, MAX_SHOWN).map(({ psalm, line }) => {
        const verse = readPsalm(texts, psalm).find((other) => other.line === line);
        if (verse === undefined) return null;
        return (
          <VerseEntry
            key={`${psalm}-${line}`}
            reference={formatReference(psalm, [verse.number])}
            words={markWords(verse.text, words)}
            onPress={() => onOpen(psalm, verse.number)}
          />
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    marginHorizontal: SPACE[4],
    marginBottom: SPACE[3],
    paddingHorizontal: SPACE[4],
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.round,
  },
  input: { flex: 1, minHeight: TARGET.normal, paddingVertical: SPACE[2], fontFamily: FONT.text },
  count: { paddingHorizontal: SPACE[5], paddingBottom: SPACE[2] },
});
