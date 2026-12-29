import { useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toReaderProps } from '../../accessibility/reader-words';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useContentState, type ContentState } from '../../content/content-context';
import { DayLamp } from '../../light/day-lamp';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Button, LinkButton } from '../../ui/button';
import { BelowStatusBar, Screen, useThreadMargins } from '../../ui/screen';
import { DetailSheet } from './detail-sheet';
import {
  describeFailure,
  describeProgress,
  describeSpokenProgress,
  type InstallationView,
  type ProgressView,
} from './installation-view';
import { useGlidingValue } from './use-gliding-value';

/** Largeur de lecture au plus, en dp : sur tablette, une phrase ne traverse pas l'écran. */
const TEXT_WIDTH = 560;

/** L'écran tant que la base n'est pas prête : installation en cours, ou arrêtée. */
export function InstallationScreen() {
  const { state, retry } = useContentState();
  // Base prête : la mise en page racine montre l'app à la place, ce rendu ne dure qu'un instant.
  if (state.status === 'ready') return <Screen />;
  return <InstallationPage state={state} onRetry={retry} />;
}

type InstallationPageProps = {
  readonly state: Exclude<ContentState, { status: 'ready' }>;
  readonly onRetry: () => void;
};

function InstallationPage({ state, onRetry }: InstallationPageProps) {
  const { shape, duration } = useAppTheme();
  const isStopped = state.status === 'failed';
  const view = isStopped ? describeFailure(state) : describeProgress(state);
  const lampShare = useGlidingValue(view.lampShare, duration.slow);
  return (
    <Screen>
      <DayLamp color="white" top={lampShare * shape.height} />
      <InstallationText view={view}>
        {view.progress !== null && <Progress progress={view.progress} />}
        {view.canRetry && (
          <FailureActions detail={view.hasDetail && isStopped ? state.detail : null} onRetry={onRetry} />
        )}
      </InstallationText>
    </Screen>
  );
}

type InstallationTextProps = {
  readonly view: InstallationView;
  readonly children: ReactNode;
};

/** Le texte tient en bas, sous le pouce ; il défile si le téléphone l'agrandit trop. */
function InstallationText({ view, children }: InstallationTextProps) {
  const sides = useThreadMargins();
  const { bottom } = useSafeAreaInsets();
  const ends = { paddingTop: SPACE[10], paddingBottom: bottom + SPACE[10] };
  return (
    <BelowStatusBar>
      <ScrollView contentContainerStyle={[styles.page, sides, ends]}>
        <View style={styles.text}>
          <SpokenStatus sentence={view.title} style={styles.sentences}>
            <AppText type="mass" heading>
              {view.title}
            </AppText>
            <AppText type="ui">{view.body}</AppText>
          </SpokenStatus>
          {children}
        </View>
      </ScrollView>
    </BelowStatusBar>
  );
}

/** Progression réelle. Sa place est gardée dès le début : le texte ne bouge pas quand le compte arrive. */
function Progress({ progress }: { readonly progress: ProgressView }) {
  const { shape } = useAppTheme();
  const measure = (type: 'count' | 'small') => resolveTypeSize(type, shape.fontScale, shape.width).lineHeight;
  const { percent, amount } = progress;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Installation des textes"
      {...toReaderProps(Platform.OS, {
        accessibilityState: { busy: true },
        accessibilityValue: {
          ...(percent === null ? {} : { min: 0, max: 100, now: percent }),
          text: describeSpokenProgress(progress),
        },
      })}
      style={[styles.progress, { minHeight: measure('count') + measure('small') }]}
    >
      {percent !== null && (
        <AppText type="count" numerals="lining">
          {`${percent} %`}
        </AppText>
      )}
      {amount !== null && (
        <AppText type="small" tone="inkSoft" numerals="lining">
          {amount}
        </AppText>
      )}
    </View>
  );
}

type FailureActionsProps = {
  /** Texte technique, ou `null` si l'échec se comprend sans lui. */
  readonly detail: string | null;
  readonly onRetry: () => void;
};

function FailureActions({ detail, onRetry }: FailureActionsProps) {
  const [isDetailShown, setDetailShown] = useState(false);
  return (
    <View style={styles.actions}>
      <Button label="Réessayer" onPress={onRetry} />
      {detail !== null && (
        <>
          <LinkButton label="Voir le détail" onPress={() => setDetailShown(true)} />
          <DetailSheet visible={isDetailShown} detail={detail} onClose={() => setDetailShown(false)} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'flex-end' },
  text: { maxWidth: TEXT_WIDTH },
  sentences: { gap: SPACE[4] },
  progress: { marginTop: SPACE[6], justifyContent: 'flex-start' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE[2],
    marginTop: SPACE[6],
  },
});
