import { useRouter, type Href } from 'expo-router';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import { useChurchDirectory } from '../churches/use-churches';
import { useDevotions, useExamination, useHasLectio, useRosaries } from '../../companion/use-texts';
import { useLibrary } from '../../library/library-context';
import { useToday } from '../../liturgy/use-today';
import type { SearchState } from '../../search/types';
import { useSearch } from '../../search/use-search';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { listAppEntries, listFirstEntries, searchEntries, type AppEntry } from './app-index';
import { BookTitles, usePreparedBookTitles } from './book-titles';
import { ResultRow } from './result-row';
import { SearchField } from './search-field';
import { describeSearch } from './search-view';
import { useOrdinary } from './use-ordinary';

/** Écrans qui n'ont rien à montrer sans leurs textes : la recherche ne les propose pas. */
function useAbsentScreens(): ReadonlySet<Href> {
  const [hasLectio, examination, churches] = [useHasLectio(), useExamination(), useChurchDirectory()];
  return useMemo(() => {
    const absent = new Set<Href>();
    if (!hasLectio) absent.add('/lectio');
    if (examination === null) absent.add('/examen');
    if (churches === null) absent.add('/eglises');
    return absent;
  }, [hasLectio, examination, churches]);
}

/**
 * « Chercher » : une prière, un chapelet, une heure, un saint, un livre de la Bible, par leur nom ; dessous, les livres à lire,
 * puis les textes de la messe en latin qui ont ces mots. Rien n'est gardé.
 */
export function SearchScreen() {
  const router = useRouter();
  const devotions = useDevotions();
  const rosaries = useRosaries();
  const library = useLibrary();
  const absent = useAbsentScreens();
  const [typed, setTyped] = useState('');
  const latin = useSearch(typed, useOrdinary());
  usePreparedBookTitles();
  const field = useRef<TextInputInstance>(null);
  const entries = useMemo(
    () =>
      listAppEntries({
        ...{ devotions, rosaries, absent, books: library?.books ?? [] },
        bible: library?.bibles.find(({ language }) => language === 'fr')?.id ?? null,
      }),
    [devotions, rosaries, absent, library],
  );
  const found = useMemo(() => searchEntries(entries, typed), [entries, typed]);
  const clear = () => {
    setTyped('');
    field.current?.focus();
  };
  const header = (
    <>
      <PageHeader title="Chercher" />
      <SearchField
        ref={field}
        value={typed}
        label="Chercher dans l’app"
        placeholder="Une prière, un livre, un saint"
        onChange={setTyped}
        onClear={clear}
      />
    </>
  );
  return (
    <KeyboardRoom>
      <ScrollPage bottom="alone" header={header}>
        {found === null ? (
          <>
            <SectionTitle>Pour commencer</SectionTitle>
            <Entries entries={listFirstEntries(entries)} />
          </>
        ) : (
          <View style={styles.results}>
            {found.length === 0 ? (
              <PageText isSoft>Rien de ce nom ici.</PageText>
            ) : (
              <Entries entries={found} />
            )}
            {library !== null && library.bibles.length > 0 && (
              <PillButton
                label="Chercher dans la Bible"
                onPress={() => router.navigate({ pathname: '/bible/recherche', params: { mots: typed } })}
                style={styles.bible}
              />
            )}
            <BookTitles typed={typed} />
            <LatinResults state={latin} typed={typed} />
          </View>
        )}
      </ScrollPage>
    </KeyboardRoom>
  );
}

/** Textes de la messe, en latin. Rien ne s'affiche tant qu'il n'y a rien à montrer ni à réessayer. */
function LatinResults({ state, typed }: { readonly state: SearchState; readonly typed: string }) {
  const today = useToday();
  const results = state.status === 'ready' ? (state.outcome?.results ?? []) : [];
  if (state.status === 'ready' && results.length === 0) return null;
  const { title, body } = describeSearch(state, typed);
  return (
    <View>
      <SectionTitle>Dans la messe, en latin</SectionTitle>
      <SpokenStatus sentence={title} style={styles.message}>
        <AppText type="small" family={FONT.text} tone="inkSoft" numerals="lining">
          {body === null ? title : `${title} ${body}`}
        </AppText>
      </SpokenStatus>
      {results.map((result, index) => (
        <ResultRow
          key={result.id}
          result={result}
          today={today}
          isFirst={index === 0}
          isLast={index === results.length - 1}
        />
      ))}
      {state.status === 'unavailable' && (
        <PillButton label="Réessayer" onPress={() => state.retry()} style={styles.bible} />
      )}
    </View>
  );
}

function Entries({ entries }: { readonly entries: readonly AppEntry[] }) {
  const router = useRouter();
  return (
    <RowGroup>
      {entries.map(({ title, kind, href, isTab = false }) => (
        <Row
          key={`${kind} ${title}`}
          title={title}
          text={kind}
          // Revient aux onglets : les empiler une seconde fois garderait deux pages de lecture.
          onPress={() => (isTab ? router.dismissTo(href) : router.navigate(href))}
        />
      ))}
    </RowGroup>
  );
}

const styles = StyleSheet.create({
  results: { gap: SPACE[4], paddingTop: SPACE[2] },
  bible: { alignSelf: 'flex-start', marginHorizontal: SPACE[5] },
  message: { paddingHorizontal: SPACE[5], paddingBottom: SPACE[3] },
});
