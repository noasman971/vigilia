import { useSyncExternalStore } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { SpokenStatus } from '../accessibility/spoken-status';
import { useBottomSpace } from '../navigation/use-bottom-space';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { AppText } from './app-text';

const SHOWN_MS = 2600;
const FADE_MS = 180;

let words: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function publish(next: string | null) {
  words = next;
  for (const listener of listeners) listener();
}

/** Dit quelques mots en bas de l'écran, puis se tait. « » : se tait tout de suite. */
export function say(sentence: string, duration = SHOWN_MS): void {
  clearTimeout(timer);
  publish(sentence === '' ? null : sentence);
  if (sentence !== '') timer = setTimeout(() => publish(null), duration);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Place de ces mots : au-dessus des onglets, une seule fois dans l'app. Elle laisse passer les touches. */
export function BriefNotice() {
  const sentence = useSyncExternalStore(subscribe, () => words);
  const { tabSpace } = useBottomSpace();
  const { colors, duration } = useAppTheme();
  const isStill = duration.page === 0;
  return (
    <SpokenStatus
      sentence={sentence}
      pointerEvents="none"
      style={[styles.place, { bottom: tabSpace + SPACE[4] }]}
    >
      {sentence !== null && (
        <Animated.View
          key={sentence}
          entering={isStill ? undefined : FadeInDown.duration(FADE_MS)}
          exiting={isStill ? undefined : FadeOut.duration(FADE_MS)}
          style={[styles.notice, { backgroundColor: colors.rim, borderColor: `${colors.onRim}66` }]}
        >
          <AppText type="label" style={[styles.words, { color: colors.onRim }]}>
            {sentence}
          </AppText>
        </Animated.View>
      )}
    </SpokenStatus>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: SPACE[6], right: SPACE[6] },
  notice: {
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.large,
    boxShadow: '0 6px 18px #00000055',
  },
  words: { textAlign: 'center' },
});
