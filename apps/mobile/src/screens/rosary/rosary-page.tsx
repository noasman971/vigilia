import { useEffect, useRef, useState } from 'react';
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
import { useTodayView } from '../../liturgy/use-today-view';
import { useGoBack } from '../../navigation/use-go-back';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { TextSettingsSheet } from '../../sheets/text-settings-sheet';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { Touchable } from '../../ui/touchable';
import { MysteriesSheet } from './mysteries-sheet';
import { isBounce } from './page-gesture';
import { RingView } from './ring-view';
import { RosaryBar } from './rosary-bar';
import { describeRosaryLayout } from './rosary-layout';
import { buildStepBlocks } from './rosary-text';
import { describeRosaryStep } from './rosary-words';
import { StepField } from './step-field';
import { usePageGestures } from './use-page-gestures';
import type { RosaryProgress } from './use-rosary';

/** « Touchez la page pour avancer. » disparaît après autant de touches. */
const HINTED_TOUCHES = 3;
const HEADER_HEIGHT = 52;

/** Actions du lecteur d'écran sur la page, qui est pour lui un seul élément. */
const PAGE_ACTIONS = [
  { name: 'activate', label: 'Grain suivant' },
  { name: 'previous', label: 'Grain précédent' },
  { name: 'read', label: 'Lire la prière' },
] as const;

type RosaryPageProps = {
  readonly progress: RosaryProgress;
  /** Rend faux au bout du chapelet, où rien ne bouge. */
  readonly onMove: (direction: 1 | -1) => boolean;
  readonly onChangeSeries: (series: MysterySeries) => void;
  readonly onRestart: () => void;
  readonly onFinish: () => void;
};

/**
 * Chapelet en cours. Toute la page avance ; au dernier grain, seul « Terminer » ferme l'écran, pour ne pas sortir sans
 * le vouloir quand on ne regarde pas. Rien ne compte ni ne félicite.
 */
export function RosaryPage({ progress, onMove, onChangeSeries, onRestart, onFinish }: RosaryPageProps) {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  const { day } = useTodayView();
  // Place mesurée entre l'en-tête et la barre : le cadre et ses grains la suivent.
  const [zone, setZone] = useState({ width: 0, height: 0 });
  const [touches, setTouches] = useState(0);
  const [sheet, setSheet] = useState<'mysteries' | 'text' | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const movedAt = useRef<number | null>(null);
  const pageRef = useFocusOnOpen();
  const layout = describeRosaryLayout(shape);
  const { inset } = layout;
  const words = describeRosaryStep(progress.step, progress.series);
  const blocks = useStepBlocks(progress);
  useScreenAwake(settings.keepAwake, 'chapelet');

  const move = (direction: 1 | -1) => {
    if (!onMove(direction)) return;
    movedAt.current = Date.now();
    if (direction === 1) setTouches((count) => count + 1);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  const isTooSoon = () => isBounce(movedAt.current, Date.now());
  // Depuis la barre : un doigt qui rebondit ne passe pas deux grains. Le lecteur d'écran, lui, appelle `move`.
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
  const close = () => setSheet(null);

  return (
    <Screen>
      <BelowStatusBar>
        <RosaryHeader />
        <View
          testID="rosary-zone"
          style={styles.zone}
          onLayout={({ nativeEvent: { layout: place } }: LayoutChangeEvent) =>
            setZone({ width: place.width, height: place.height })
          }
        >
          {zone.height > 0 && (
            <RingView
              width={zone.width}
              height={zone.height}
              step={progress.step}
              color={day?.color?.color ?? null}
              inkDistance={layout.inkDistance}
            />
          )}
          {/* Les marges se touchent aussi, à côté du défilement et non autour de lui. */}
          <View
            {...gestures}
            testID="rosary-margins"
            accessible={false}
            importantForAccessibility="no"
            style={styles.margins}
          />
          <ScrollView
            ref={scrollRef}
            style={[styles.scroll, { left: inset.x, right: inset.x, top: inset.y, bottom: inset.y }]}
            contentContainerStyle={styles.content}
          >
            <View
              ref={pageRef}
              {...gestures}
              accessible
              accessibilityRole="button"
              accessibilityLabel={words.spoken}
              accessibilityActions={PAGE_ACTIONS}
              onAccessibilityAction={act}
              style={styles.content}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={styles.content}
              >
                <StepField
                  words={words}
                  blocks={settings.showRosaryText ? blocks : null}
                  layout={layout}
                  hasHint={touches < HINTED_TOUCHES && !progress.isLast}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </BelowStatusBar>
      <RosaryBar
        layout={layout}
        onPrevious={progress.isFirst ? null : () => press(-1)}
        onNext={progress.isLast ? null : () => press(1)}
        onFinish={finish}
        onOpenMysteries={() => setSheet('mysteries')}
        onOpenTextSettings={() => setSheet('text')}
      />
      <MysteriesSheet
        visible={sheet === 'mysteries'}
        series={progress.series}
        onClose={close}
        onChangeSeries={onChangeSeries}
        onRestart={onRestart}
      />
      <TextSettingsSheet visible={sheet === 'text'} onClose={close} />
    </Screen>
  );
}

/** « Retour » est en haut : la barre du bas a déjà quatre commandes. Posé par-dessus la lueur, qui déborde ici. */
function RosaryHeader() {
  const goBack = useGoBack();
  return (
    <View style={styles.header}>
      <Touchable onPress={goBack} style={styles.back}>
        <Icon name="left" />
        <AppText type="ui">Retour</AppText>
      </Touchable>
    </View>
  );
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
  header: { flexDirection: 'row', zIndex: 1 },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[1],
    minHeight: HEADER_HEIGHT,
    paddingLeft: SPACE[3],
    paddingRight: SPACE[5],
  },
  zone: { flex: 1 },
  margins: StyleSheet.absoluteFill,
  scroll: { position: 'absolute' },
  content: { flexGrow: 1 },
});
