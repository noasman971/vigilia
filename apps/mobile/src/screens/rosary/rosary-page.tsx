import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type HostInstance,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { announce } from '../../accessibility/announce';
import { useContentState } from '../../content/content-context';
import type { MysterySeries } from '../../devotions/rosary-steps';
import { useGoBack } from '../../navigation/use-go-back';
import { useFavourite } from '../../personal/use-personal';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { TextSettingsSheet } from '../../sheets/text-settings-sheet';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { PageHeader } from '../../ui/page';
import { Chips, RoundButton } from '../../ui/pills';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { MysteriesSheet } from './mysteries-sheet';
import { MysteryView } from './mystery-view';
import { isBounce } from './page-gesture';
import { FooterFade, RosaryFooter } from './rosary-footer';
import { describeRosaryLayout } from './rosary-layout';
import { buildStepBlocks } from './rosary-text';
import { describeRosaryStep, SERIES_CHOICES } from './rosary-words';
import { StepView } from './step-view';
import { usePageGestures } from './use-page-gestures';
import { speakRosaryPlace, type RosaryProgress } from './use-rosary';

/** Zone entre l'en-tête et les boutons, en part de l'écran, avant sa mesure. */
const EXPECTED_ZONE_SHARE = 0.7;

/** Actions du lecteur d'écran sur la page, qui est pour lui un seul élément. */
const BEAD_ACTIONS = [
  { name: 'activate', label: 'Grain suivant' },
  { name: 'previous', label: 'Grain précédent' },
  { name: 'read', label: 'Lire la prière' },
] as const;
const MYSTERY_ACTIONS = [
  { name: 'activate', label: 'Prier la dizaine' },
  { name: 'previous', label: 'Grain précédent' },
] as const;

type RosaryPageProps = {
  readonly progress: RosaryProgress;
  /** Méditation du mystère, sous son nom, quand l'app en aura le texte. */
  readonly meditation?: ReactNode;
  /** Rend faux au bout du chapelet, où rien ne bouge. */
  readonly onMove: (direction: 1 | -1) => boolean;
  readonly onChangeSeries: (series: MysterySeries) => void;
  readonly onRestart: () => void;
  readonly onFinish: () => void;
};

/**
 * Chapelet en cours : à chaque dizaine, la page du mystère, puis les grains. Toute la page avance ; au dernier grain, seul
 * « Terminer » ferme l'écran, pour ne pas sortir sans le vouloir quand on ne regarde pas. Rien ne compte ni ne félicite.
 */
export function RosaryPage(props: RosaryPageProps) {
  const { progress, meditation, onMove, onChangeSeries, onRestart, onFinish } = props;
  const { series, step, isMystery, isFirst, isLast } = progress;
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  const goBack = useGoBack();
  const [zoneHeight, setZoneHeight] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'mysteries' | 'toText' | 'text' | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const movedAt = useRef<number | null>(null);
  const pageRef = useFocusOnOpen();
  const hasText = settings.showRosaryText;
  const layout = describeRosaryLayout(shape, zoneHeight ?? shape.height * EXPECTED_ZONE_SHARE, hasText);
  const blocks = useStepBlocks(progress);
  useScreenAwake(settings.keepAwake, 'chapelet');

  const move = (direction: 1 | -1) => {
    if (!onMove(direction)) return;
    movedAt.current = Date.now();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  const isTooSoon = () => isBounce(movedAt.current, Date.now());
  // Depuis les boutons : un doigt qui rebondit ne passe pas deux grains. Le lecteur d'écran, lui, appelle `move`.
  const press = (direction: 1 | -1) => {
    if (!isTooSoon()) move(direction);
  };
  // « Terminer » arrive sous le doigt qui touchait « Suivant » : un appui double ne ferme pas l'écran.
  const finish = () => {
    if (!isTooSoon()) onFinish();
  };
  const gestures = usePageGestures(move);
  const act = ({ nativeEvent }: AccessibilityActionEvent) => {
    if (nativeEvent.actionName === 'activate') move(1);
    if (nativeEvent.actionName === 'previous') move(-1);
    if (nativeEvent.actionName === 'read') announce(blocks.map(({ spoken }) => spoken).join(' '));
  };
  const measureZone = ({ nativeEvent }: LayoutChangeEvent) => setZoneHeight(nativeEvent.layout.height);

  return (
    <Screen>
      <BelowStatusBar>
        <PageHeader title="Le chapelet" onBack={goBack}>
          <FavouriteHeart series={series} />
          <RoundButton
            icon="settings"
            label="Mystères et réglages du chapelet"
            onPress={() => setSheet('mysteries')}
          />
        </PageHeader>
        <View testID="rosary-zone" style={styles.fill} onLayout={measureZone}>
          <ScrollView
            ref={scrollRef}
            style={styles.fill}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {isFirst && (
              <Chips label="Mystères" choices={SERIES_CHOICES} value={series} onChange={onChangeSeries} />
            )}
            {/* La même vue pour le mystère et pour les grains : le lecteur d'écran y reste posé. */}
            <View
              ref={pageRef}
              {...gestures}
              accessible
              accessibilityRole="button"
              accessibilityLabel={speakRosaryPlace(progress)}
              accessibilityActions={isMystery ? MYSTERY_ACTIONS : BEAD_ACTIONS}
              onAccessibilityAction={act}
              style={styles.content}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={styles.content}
              >
                {isMystery && step.kind === 'decade' ? (
                  <MysteryView series={series} decade={step.decade} layout={layout} />
                ) : (
                  <StepView
                    step={step}
                    words={describeRosaryStep(step, series)}
                    blocks={hasText ? blocks : null}
                    layout={layout}
                  />
                )}
              </View>
            </View>
            {isMystery && meditation !== undefined && <View style={styles.meditation}>{meditation}</View>}
          </ScrollView>
          <FooterFade />
        </View>
      </BelowStatusBar>
      <RosaryFooter
        nextLabel={isMystery ? 'Prier la dizaine' : isLast ? 'Terminer' : 'Suivant'}
        isNextWide={isMystery}
        hasPrevious={!isFirst}
        onPrevious={() => press(-1)}
        onNext={isLast ? finish : () => press(1)}
      />
      <MysteriesSheet
        visible={sheet === 'mysteries'}
        series={series}
        onClose={() => setSheet(null)}
        onClosed={() => setSheet((current) => (current === 'toText' ? 'text' : current))}
        onChangeSeries={onChangeSeries}
        onRestart={onRestart}
        onOpenTextSettings={() => setSheet('toText')}
      />
      <TextSettingsSheet visible={sheet === 'text'} onClose={() => setSheet(null)} />
    </Screen>
  );
}

/** Le cœur : garde cette série parmi les favoris. */
function FavouriteHeart({ series }: { readonly series: MysterySeries }) {
  const { isKept, toggle } = useFavourite({ kind: 'rosary', id: series });
  return <RoundButton icon="heart" label="Favori" isActive={isKept} onPress={toggle} />;
}

function useStepBlocks({ step }: RosaryProgress) {
  const { state } = useContentState();
  const { settings } = useSettings();
  if (state.status !== 'ready') throw new Error('Chapelet : la base de contenu n’est pas prête.');
  return buildStepBlocks(step.prayer, state.content.texts, settings);
}

/** À l'ouverture, le lecteur d'écran se pose sur la page : une touche avance alors tout de suite. */
function useFocusOnOpen() {
  const ref = useRef<HostInstance>(null);
  useEffect(() => {
    if (ref.current !== null) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
  }, []);
  return ref;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  meditation: { paddingHorizontal: SPACE[5], paddingBottom: SPACE[7] },
});
