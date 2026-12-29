import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useLibraryState } from '../../library/library-context';
import type { LibraryState } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PillButton } from '../../ui/pills';
import { describeFailure, describeProgress } from '../installation/installation-view';

/** Une bibliothèque déjà installée s'ouvre plus vite : l'annonce ne passe pas à l'écran pour rien. En ms. */
const QUIET_START = 400;
/** App construite sans bibliothèque (dépôt public) : il n'y a rien à attendre, donc rien à dire. */
const NOT_SHIPPED_PATTERN = /sans bibliothèque/;

type Notice = { readonly title: string; readonly text: string | null; readonly canRetry: boolean };

function describeNotice(state: LibraryState): Notice | null {
  if (state.status === 'installing') {
    const { progress } = describeProgress(state);
    const percent = progress === null || progress.percent === null ? null : `${progress.percent} %`;
    return { title: 'Les Bibles s’installent sur votre téléphone.', text: percent, canRetry: false };
  }
  if (state.status === 'ready' || NOT_SHIPPED_PATTERN.test(state.detail)) return null;
  const title =
    state.reason === 'no-space'
      ? 'Il manque de la place pour installer les Bibles.'
      : 'Les Bibles n’ont pas pu être installées.';
  return { title, text: describeFailure(state).body, canRetry: true };
}

/** Bibles en cours d'installation, ou arrêtées. Le psautier latin se lit dessous. */
export function LibraryNotice() {
  const { state, retry } = useLibraryState();
  const { colors } = useAppTheme();
  const [isQuiet, setQuiet] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setQuiet(false), QUIET_START);
    return () => clearTimeout(timer);
  }, []);
  const notice = describeNotice(state);
  if (notice === null || (isQuiet && state.status === 'installing')) return null;
  return (
    <View style={[styles.notice, { backgroundColor: colors.block }]}>
      <SpokenStatus sentence={notice.title} style={styles.words}>
        <AppText type="label">{notice.title}</AppText>
        {notice.text !== null && (
          <AppText type="ui" family={FONT.text} tone="inkSoft" numerals="lining">
            {notice.text}
          </AppText>
        )}
      </SpokenStatus>
      {notice.canRetry && <PillButton label="Réessayer" onPress={retry} />}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    alignItems: 'flex-start',
    gap: SPACE[3],
    marginHorizontal: SPACE[4],
    marginTop: SPACE[4],
    padding: SPACE[4],
    borderRadius: RADIUS.card,
  },
  words: { alignSelf: 'stretch', gap: SPACE[1] },
});
