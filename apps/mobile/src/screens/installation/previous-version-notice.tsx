import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useContentState, type ContentState } from '../../content/content-context';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Block } from '../../ui/block';
import { Button, LinkButton } from '../../ui/button';
import { DetailSheet } from './detail-sheet';

/**
 * Encart : les nouveaux textes n'ont pas pu être installés, ceux d'avant servent encore. Rien d'affiché
 * sinon. À poser en haut d'un écran.
 */
export function PreviousVersionNotice() {
  const { state } = useContentState();
  if (state.status !== 'ready' || !state.keptPreviousVersion) return null;
  return <Notice state={state} />;
}

function Notice({ state }: { readonly state: Extract<ContentState, { status: 'ready' }> }) {
  const { retry } = useContentState();
  const [isDetailShown, setDetailShown] = useState(false);
  // Un nouvel essai ne change l'état qu'à sa fin : tant que c'est le même, l'essai est en cours.
  const [retriedState, setRetriedState] = useState<ContentState | null>(null);
  const isRetrying = retriedState === state;
  const title = isRetrying ? 'Nouvel essai en cours.' : 'Les nouveaux textes n’ont pas pu être installés.';
  const startRetry = () => {
    setRetriedState(state);
    retry();
  };
  return (
    <Block tone="block">
      <SpokenStatus sentence={title} style={styles.sentences}>
        <AppText type="block" heading>
          {title}
        </AppText>
        <AppText type="ui">La version précédente reste en service. Vous pouvez prier avec elle.</AppText>
      </SpokenStatus>
      {/* Garde la touche : un bouton éteint la laisserait à la page de lecture, qui effacerait ses barres. */}
      <View onStartShouldSetResponder={() => true} style={styles.actions}>
        <Button
          label="Réessayer"
          disabled={isRetrying}
          accessibilityState={{ disabled: isRetrying, busy: isRetrying }}
          onPress={startRetry}
        />
        <LinkButton label="Voir le détail" onPress={() => setDetailShown(true)} />
      </View>
      <DetailSheet visible={isDetailShown} detail={state.detail} onClose={() => setDetailShown(false)} />
    </Block>
  );
}

const styles = StyleSheet.create({
  sentences: { gap: SPACE[2] },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE[2],
    marginTop: SPACE[4],
  },
});
