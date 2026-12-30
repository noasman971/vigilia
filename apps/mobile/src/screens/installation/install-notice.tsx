import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import type { LibraryState } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PillButton } from '../../ui/pills';
import { describeFailure, describeProgress } from './installation-view';

/** Une bibliothèque déjà installée s'ouvre plus vite : l'annonce ne passe pas à l'écran pour rien. En ms. */
const QUIET_START = 400;
/** App construite sans bibliothèque (dépôt public) : il n'y a rien à attendre, donc rien à dire. */
const NOT_SHIPPED_PATTERN = /sans bibliothèque/;

/** Ce que l'avis dit de ces textes. */
export type NoticeWords = {
  /** « Les Bibles s’installent sur votre téléphone. » */
  readonly installing: string;
  readonly noSpace: string;
  readonly failed: string;
};

type Notice = { readonly title: string; readonly text: string | null; readonly canRetry: boolean };

/** Vrai si l'installation s'est arrêtée ; faux si l'app est construite sans ces textes. */
export const isInstallStopped = (state: LibraryState): boolean =>
  state.status === 'failed' && !NOT_SHIPPED_PATTERN.test(state.detail);

function describeNotice(state: LibraryState, words: NoticeWords): Notice | null {
  if (state.status === 'installing') {
    const { progress } = describeProgress(state);
    const percent = progress === null || progress.percent === null ? null : `${progress.percent} %`;
    return { title: words.installing, text: percent, canRetry: false };
  }
  if (state.status === 'ready' || !isInstallStopped(state)) return null;
  const title = state.reason === 'no-space' ? words.noSpace : words.failed;
  return { title, text: describeFailure(state).body, canRetry: true };
}

type InstallNoticeProps = {
  readonly state: LibraryState;
  readonly retry: () => void;
  readonly words: NoticeWords;
};

/** Textes en cours d'installation, ou arrêtés ; rien une fois prêts. Le reste de la page se lit dessous. */
export function InstallNotice({ state, retry, words }: InstallNoticeProps) {
  const { colors } = useAppTheme();
  const [isQuiet, setQuiet] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setQuiet(false), QUIET_START);
    return () => clearTimeout(timer);
  }, []);
  const notice = describeNotice(state, words);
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
