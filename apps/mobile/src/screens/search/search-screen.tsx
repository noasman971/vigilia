import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type TextInputInstance } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { StillThread } from '../../light/still-thread';
import { useToday } from '../../liturgy/use-today';
import { BackRim } from '../../navigation/back-rim';
import { useSearch } from '../../search/use-search';
import type { SearchResult, SearchState } from '../../search/types';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Button } from '../../ui/button';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { BelowStatusBar, Screen, ScreenTitle, useThreadMargins } from '../../ui/screen';
import { ResultRow } from './result-row';
import { SearchField } from './search-field';
import { describeSearch } from './search-view';
import { useOrdinary } from './use-ordinary';

const listResults = (state: SearchState): readonly SearchResult[] =>
  state.status === 'ready' ? (state.outcome?.results ?? []) : [];

/** Recherche : un champ sous le pouce, et les textes trouvés, pendus au fil. Rien n'est gardé. */
export function SearchScreen() {
  const [typed, setTyped] = useState('');
  const state = useSearch(typed, useOrdinary());
  const today = useToday();
  const field = useRef<TextInputInstance>(null);
  const clear = () => {
    setTyped('');
    field.current?.focus();
  };
  return (
    <Screen>
      <KeyboardRoom>
        <View style={styles.fill}>
          <StillThread color={null} />
          <BelowStatusBar>
            <FlatList
              data={listResults(state)}
              keyExtractor={({ id }) => String(id)}
              renderItem={({ item }) => <ResultRow result={item} today={today} />}
              ListHeaderComponent={<SearchHeader state={state} typed={typed} />}
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            />
          </BelowStatusBar>
        </View>
        <BackRim>
          <SearchField ref={field} value={typed} onChange={setTyped} onClear={clear} />
        </BackRim>
      </KeyboardRoom>
    </Screen>
  );
}

type SearchHeaderProps = { readonly state: SearchState; readonly typed: string };

/** Titre, puis où en est la recherche. */
function SearchHeader({ state, typed }: SearchHeaderProps) {
  const sides = useThreadMargins();
  const { title, body } = describeSearch(state, typed);
  return (
    <>
      <ScreenTitle>Recherche</ScreenTitle>
      <View style={[sides, styles.message]}>
        <SpokenStatus sentence={title} style={styles.sentences}>
          <AppText type="ui" numerals="lining">
            {title}
          </AppText>
          {body !== null && (
            <AppText type="ui" tone="inkSoft">
              {body}
            </AppText>
          )}
        </SpokenStatus>
        {state.status === 'unavailable' && <Button label="Réessayer" onPress={() => state.retry()} />}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingBottom: SPACE[6] },
  message: { alignItems: 'flex-start', gap: SPACE[4], paddingBottom: SPACE[4] },
  sentences: { gap: SPACE[2] },
});
