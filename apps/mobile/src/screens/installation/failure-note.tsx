import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useContentState, type ContentState } from '../../content/content-context';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Button, LinkButton } from '../../ui/button';
import { DetailSheet } from './detail-sheet';

type FailureNoteProps = {
  /** « Nous n'avons pas pu préparer cette messe. » */
  readonly sentence: string;
  /** Texte technique de « Voir le détail » (`describeTaskFailure`). */
  readonly detail: string;
};

/** Page de prière qui ne se prépare pas : ce qui se passe, un nouvel essai, le détail. */
export function FailureNote({ sentence, detail }: FailureNoteProps) {
  const { state, retry } = useContentState();
  const [isDetailShown, setDetailShown] = useState(false);
  // Un nouvel essai ne change l'état qu'à sa fin : tant que c'est le même, l'essai est en cours.
  const [retriedState, setRetriedState] = useState<ContentState | null>(null);
  const isRetrying = retriedState === state;
  // Un second échec s'entend : la phrase a changé entre-temps.
  const shownSentence = isRetrying ? 'Nouvel essai en cours.' : sentence;
  const startRetry = () => {
    setRetriedState(state);
    retry();
  };
  return (
    <View style={styles.note}>
      <SpokenStatus sentence={shownSentence} isNews>
        <AppText type="ui" family={FONT.text}>
          {shownSentence}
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
