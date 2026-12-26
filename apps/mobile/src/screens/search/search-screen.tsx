import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useToday } from '../../liturgy/use-today';
import { useSearch } from '../../search/use-search';
import type { SearchResult, SearchState } from '../../search/types';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Screen } from '../../ui/screen';
import { ResultRow } from './result-row';
import { SearchField } from './search-field';
import { SearchStart } from './search-start';
import { describeSearch } from './search-view';
import { useOrdinary } from './use-ordinary';

const listResults = (state: SearchState): readonly SearchResult[] =>
  state.status === 'ready' ? (state.outcome?.results ?? []) : [];

/** Recherche : un champ en haut, et les textes trouvés dessous. Rien n'est gardé. */
export function SearchScreen() {
  const [typed, setTyped] = useState('');
  const state = useSearch(typed, useOrdinary());
  const today = useToday();
  const { top, bottom } = useSafeAreaInsets();
  const field = useRef<TextInputInstance>(null);
  const clear = () => {
    setTyped('');
    field.current?.focus();
  };
  const results = listResults(state);
  return (
    <Screen>
      <KeyboardRoom>
        <View style={[styles.fill, { paddingTop: top }]}>
          <PageHeader title="Recherche" />
          <SearchField ref={field} value={typed} onChange={setTyped} onClear={clear} />
          <FlatList
            data={results}
            keyExtractor={({ id }) => String(id)}
            renderItem={({ item, index }) => (
              <ResultRow
                result={item}
                today={today}
                isFirst={index === 0}
                isLast={index === results.length - 1}
              />
            )}
            ListHeaderComponent={<SearchMessage state={state} typed={typed} />}
            ListFooterComponent={typed.trim() === '' ? <SearchStart /> : undefined}
            contentContainerStyle={{ paddingBottom: SPACE[7] + bottom }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        </View>
      </KeyboardRoom>
    </Screen>
  );
}

type SearchMessageProps = { readonly state: SearchState; readonly typed: string };

/** Où en est la recherche. */
function SearchMessage({ state, typed }: SearchMessageProps) {
  const { title, body } = describeSearch(state, typed);
  return (
    <View style={styles.message}>
      <SpokenStatus sentence={title} style={styles.sentences}>
        <AppText type="ui" family={FONT.text} numerals="lining">
          {title}
        </AppText>
        {body !== null && (
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {body}
          </AppText>
        )}
      </SpokenStatus>
      {state.status === 'unavailable' && <PillButton label="Réessayer" onPress={() => state.retry()} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  message: {
    alignItems: 'flex-start',
    gap: SPACE[4],
    paddingHorizontal: SPACE[5],
    paddingTop: SPACE[2],
    paddingBottom: SPACE[4],
  },
  sentences: { gap: SPACE[1] },
});
