import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRosaries } from '../../companion/use-texts';
import { MARIAN, MERCY } from '../../devotions/rosary-forms';
import { useLibraryState } from '../../library/library-context';
import type { LibraryState } from '../../library/library-types';
import { useGoBack } from '../../navigation/use-go-back';
import { useLightCandle } from '../../personal/use-personal';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PageHeader } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { CompanionRosaryScreen } from './companion-rosary-screen';
import { findAskedRosary, type RosaryRequest } from './rosary-request';
import { MERCY_NAME } from './rosary-words';

/** Titre de l'attente. Le nom des autres chapelets est dans la bibliothèque, qui n'est pas encore là. */
const WAITING_TITLES: Readonly<Record<string, string>> = { [MARIAN]: 'Le chapelet', [MERCY]: MERCY_NAME };

type RosaryScreenProps = { readonly request: RosaryRequest };

/**
 * Écran du chapelet : celui du jour, celui que l'adresse demande, ou celui qu'on a quitté il y a peu. Il attend ses textes
 * français s'ils s'installent, mais laisse prier le Rosaire en latin tout de suite : la base n'a que celui-là.
 */
export function RosaryScreen({ request }: RosaryScreenProps) {
  const { state, retry } = useLibraryState();
  const rosaries = useRosaries();
  const [isLatinChosen, setLatinChosen] = useState(false);
  useLightCandle();
  if (state.status !== 'ready' && !isLatinChosen) {
    const asked = findAskedRosary(request);
    return (
      <RosaryMessage title={WAITING_TITLES[asked] ?? 'Chapelet'} text={describeWait(state)}>
        {state.status === 'failed' && <PillButton label="Réessayer" isMain onPress={retry} />}
        {asked === MARIAN && <PillButton label="Prier en latin" onPress={() => setLatinChosen(true)} />}
      </RosaryMessage>
    );
  }
  return <CompanionRosaryScreen request={request} rosaries={rosaries} />;
}

/** Où en sont les textes français. */
function describeWait(state: Exclude<LibraryState, { readonly status: 'ready' }>): string {
  if (state.status === 'failed') {
    return state.reason === 'no-space' && state.missingMegabytes !== undefined
      ? `Il manque ${state.missingMegabytes} Mo sur le téléphone pour installer les textes du chapelet.`
      : 'Les textes français du chapelet n’ont pas pu s’installer.';
  }
  const { receivedBytes, totalBytes } = state;
  if (totalBytes === null || totalBytes === 0) return 'Les textes du chapelet s’installent.';
  return `Les textes du chapelet s’installent : ${Math.floor((100 * receivedBytes) / totalBytes)} %.`;
}

type RosaryMessageProps = {
  readonly title: string;
  readonly text: string;
  readonly children: ReactNode;
};

function RosaryMessage({ title, text, children }: RosaryMessageProps) {
  const goBack = useGoBack();
  return (
    <Screen>
      <BelowStatusBar>
        <PageHeader title={title} onBack={goBack} />
        <View style={styles.message}>
          <AppText type="ui" family={FONT.text} style={styles.centered}>
            {text}
          </AppText>
          {children}
        </View>
      </BelowStatusBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  message: { flex: 1, justifyContent: 'center', gap: SPACE[4], padding: SPACE[6] },
  centered: { textAlign: 'center' },
});
