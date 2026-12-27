import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRosaries } from '../../companion/use-texts';
import { useLibraryState } from '../../library/library-context';
import type { LibraryState, RosaryTexts } from '../../library/library-types';
import { useGoBack } from '../../navigation/use-go-back';
import { useLightCandle } from '../../personal/use-personal';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PageHeader } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { CompanionRosaryScreen } from './companion-rosary-screen';
import { RosaryPage } from './rosary-page';
import type { RosaryRequest } from './rosary-request';
import { MERCY_NAME } from './rosary-words';
import { useRosary } from './use-rosary';

type RosaryScreenProps = { readonly request: RosaryRequest };

/**
 * Écran du chapelet : celui du jour, celui que l'adresse demande, ou celui qu'on a quitté il y a peu. Il attend ses textes
 * français s'ils s'installent, mais laisse prier en latin tout de suite.
 */
export function RosaryScreen({ request }: RosaryScreenProps) {
  const { state, retry } = useLibraryState();
  const rosaries = useRosaries();
  const [isLatinChosen, setLatinChosen] = useState(false);
  useLightCandle();
  if (state.status !== 'ready' && !isLatinChosen) {
    return (
      <RosaryMessage isMercy={request.isMercy} text={describeWait(state)}>
        {state.status === 'failed' && <PillButton label="Réessayer" isMain onPress={retry} />}
        {!request.isMercy && <PillButton label="Prier en latin" onPress={() => setLatinChosen(true)} />}
      </RosaryMessage>
    );
  }
  if (rosaries !== null) return <CompanionRosaryScreen request={request} rosaries={rosaries} />;
  const rosary = state.status === 'ready' ? state.library.rosary : null;
  if (request.isMercy && rosary === null) return <MissingMercy />;
  return <OpenRosary request={request} found={rosary} />;
}

type OpenRosaryProps = RosaryScreenProps & { readonly found: RosaryTexts | null };

/** Les textes trouvés à l'ouverture valent jusqu'à la fin : un chapelet commencé en latin ne change pas en route. */
function OpenRosary({ request, found }: OpenRosaryProps) {
  const [texts] = useState(found);
  const rosary = useRosary(request, texts);
  const goBack = useGoBack();
  const finish = () => {
    rosary.finish();
    goBack();
  };
  return <RosaryPage rosary={rosary} onFinish={finish} />;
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

function MissingMercy() {
  const router = useRouter();
  return (
    <RosaryMessage isMercy text="Le texte de ce chapelet n’est pas dans l’app.">
      <PillButton label="Prier le chapelet du jour" onPress={() => router.replace('/chapelet')} />
    </RosaryMessage>
  );
}

type RosaryMessageProps = {
  readonly isMercy: boolean;
  readonly text: string;
  readonly children: ReactNode;
};

function RosaryMessage({ isMercy, text, children }: RosaryMessageProps) {
  const goBack = useGoBack();
  return (
    <Screen>
      <BelowStatusBar>
        <PageHeader title={isMercy ? MERCY_NAME : 'Le chapelet'} onBack={goBack} />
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
