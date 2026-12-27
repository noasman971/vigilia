import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import type { Devotions } from '../../companion/texts';
import { useRosaries } from '../../companion/use-texts';
import { useLibrary } from '../../library/library-context';
import { SPACE } from '../../theme/tokens';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { listAppEntries, listFirstEntries, searchEntries, type AppEntry } from './app-index';
import { SearchField } from './search-field';

/** « Chercher » : une prière, un chapelet, une heure, un saint, un livre de la Bible, par leur nom. Rien n'est gardé. */
export function CompanionSearchScreen({ devotions }: { readonly devotions: Devotions }) {
  const router = useRouter();
  const rosaries = useRosaries();
  const library = useLibrary();
  const [typed, setTyped] = useState('');
  const field = useRef<TextInputInstance>(null);
  const entries = useMemo(
    () =>
      listAppEntries({
        ...{ devotions, rosaries, books: library?.books ?? [] },
        bible: library?.bibles.find(({ language }) => language === 'fr')?.id ?? null,
      }),
    [devotions, rosaries, library],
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
            <PillButton
              label="Chercher dans la Bible"
              onPress={() => router.navigate({ pathname: '/bible/recherche', params: { mots: typed } })}
              style={styles.bible}
            />
          </View>
        )}
      </ScrollPage>
    </KeyboardRoom>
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
});
