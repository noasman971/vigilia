import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useContentState, type ContentState } from '../../content/content-context';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { useReadingColumn } from '../../reading/use-reading-column';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Button, LinkButton } from '../../ui/button';
import { BelowStatusBar } from '../../ui/screen';
import { MASS_FAILED_TEXT } from '../../ui/year-notice';
import { DetailSheet } from '../installation/detail-sheet';
import { MassActionsProvider } from './mass-actions';
import type { FailedMass } from './mass-content';
import { MassHeadingView } from './mass-heading-view';

/** Messe qui ne se prépare pas : la tête de la page si elle se calcule, ce qui se passe, et quoi faire. */
export function MassFailure({ mass }: { readonly mass: FailedMass }) {
  const router = useRouter();
  const { tabSpace } = useBottomSpace();
  const { paddingLeft, paddingRight } = useReadingColumn();
  const room = { paddingTop: SPACE[3], paddingBottom: tabSpace + SPACE[6], paddingLeft, paddingRight };
  const ignore = () => undefined;
  const actions = {
    chooseMass: (massNumber: number) => router.setParams({ messe: String(massNumber) }),
    ...{ openSource: ignore, toggleFold: ignore, showLatinOnly: ignore },
  };
  return (
    <MassActionsProvider value={actions}>
      <BelowStatusBar>
        <ScrollView contentContainerStyle={room}>
          {mass.heading !== null && <MassHeadingView heading={mass.heading} />}
          <FailureNote detail={mass.detail} />
        </ScrollView>
      </BelowStatusBar>
    </MassActionsProvider>
  );
}

function FailureNote({ detail }: { readonly detail: string }) {
  const { state, retry } = useContentState();
  const [isDetailShown, setDetailShown] = useState(false);
  // Un nouvel essai ne change l'état qu'à sa fin : tant que c'est le même, l'essai est en cours.
  const [retriedState, setRetriedState] = useState<ContentState | null>(null);
  const isRetrying = retriedState === state;
  // Un second échec s'entend : la phrase a changé entre-temps.
  const sentence = isRetrying ? 'Nouvel essai en cours.' : MASS_FAILED_TEXT;
  const startRetry = () => {
    setRetriedState(state);
    retry();
  };
  return (
    <View style={styles.note}>
      <SpokenStatus sentence={sentence} isNews>
        <AppText type="ui" family={FONT.text}>
          {sentence}
        </AppText>
      </SpokenStatus>
      <View style={styles.actions}>
        <Button
          label="Réessayer"
          disabled={isRetrying}
          accessibilityState={{ disabled: isRetrying, busy: isRetrying }}
          onPress={startRetry}
        />
        <LinkButton label="Voir le détail" onPress={() => setDetailShown(true)} />
      </View>
      <DetailSheet visible={isDetailShown} detail={detail} onClose={() => setDetailShown(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  note: { paddingTop: SPACE[6] },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE[2],
    marginTop: SPACE[4],
  },
});
