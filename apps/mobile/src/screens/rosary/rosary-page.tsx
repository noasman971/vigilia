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
import { useGoBack } from '../../navigation/use-go-back';
import { useFavourite } from '../../personal/use-personal';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { TextSettingsSheet } from '../../sheets/text-settings-sheet';
import { useAppTheme } from '../../theme/app-theme';
import { PageHeader } from '../../ui/page';
import { Chips, RoundButton } from '../../ui/pills';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { MysteriesSheet } from './mysteries-sheet';
import { MysteryView } from './mystery-view';
import { isBounce } from './page-gesture';
import { FooterFade, RosaryFooter } from './rosary-footer';
import { describeRosaryLayout } from './rosary-layout';
import { buildMeditation, buildStepPassages, findMysteryText } from './rosary-text';
import { describeRosaryStep, MERCY_NAME, SERIES_CHOICES } from './rosary-words';
import { StepView } from './step-view';
import { usePageGestures } from './use-page-gestures';
import { speakRosaryPlace, type RosarySession } from './use-rosary';

/** Zone entre l'en-tête et les boutons, en part de l'écran, avant sa mesure. */
const EXPECTED_ZONE_SHARE = 0.7;

const BEGIN_DECADE = 'Commencer la dizaine';

/** Actions du lecteur d'écran sur la page, qui est pour lui un seul élément. */
const BEAD_ACTIONS = [
  { name: 'activate', label: 'Grain suivant' },
  { name: 'previous', label: 'Grain précédent' },
  { name: 'read', label: 'Lire la prière' },
] as const;
const MYSTERY_ACTIONS = [
  { name: 'activate', label: BEGIN_DECADE },
  { name: 'previous', label: 'Grain précédent' },
] as const;
const MEDITATION_ACTIONS = [...MYSTERY_ACTIONS, { name: 'read', label: 'Lire la méditation' }] as const;

type RosaryPageProps = {
  readonly rosary: RosarySession;
  readonly onFinish: () => void;
};

/**
 * Chapelet en cours : la croix, puis à chaque dizaine la page du mystère et ses grains. Toute la page avance ; au dernier
 * pas, seul « Terminer » ferme l'écran, pour ne pas sortir sans le vouloir quand on ne regarde pas. Rien ne compte ni ne
 * félicite.
 */
export function RosaryPage({ rosary, onFinish }: RosaryPageProps) {
  const { progress, voice } = rosary;
  const { series, step, hasMysteries, isFirst, isLast } = progress;
  const { name: themeName, shape } = useAppTheme();
  const { settings } = useSettings();
  const goBack = useGoBack();
  const [zoneHeight, setZoneHeight] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'mysteries' | 'toText' | 'text' | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const movedAt = useRef<number | null>(null);
  const placeAtOpening = useRef('');
  const pageRef = useFocusOnOpen();
  const { meditation, passages } = useStepTexts(rosary);
  const layout = describeRosaryLayout(shape, zoneHeight ?? shape.height * EXPECTED_ZONE_SHARE, {
    hasText: settings.showRosaryText,
    hasPicture: themeName !== 'church',
    hasMeditation: meditation !== null,
  });
  const place = speakRosaryPlace(progress, voice);
  const isMystery = step.kind === 'mystery';
  useScreenAwake(settings.keepAwake, 'chapelet');

  const goToTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });
  const move = (direction: 1 | -1) => {
    if (!rosary.move(direction)) return;
    movedAt.current = Date.now();
    goToTop();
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
  const { gestures, scrollGuard } = usePageGestures(move);
  const act = ({ nativeEvent }: AccessibilityActionEvent) => {
    if (nativeEvent.actionName === 'activate') move(1);
    if (nativeEvent.actionName === 'previous') move(-1);
    if (nativeEvent.actionName === 'read') {
      announce(meditation?.spoken ?? passages.map(({ spoken }) => spoken).join(' '));
    }
  };
  const openMysteries = () => {
    placeAtOpening.current = place;
    setSheet('mysteries');
  };
  // Sous la feuille, la phrase se perdrait : la nouvelle place se dit une fois la feuille partie.
  const noteClosed = () => {
    setSheet((current) => (current === 'toText' ? 'text' : current));
    if (place !== placeAtOpening.current) announce(place);
    placeAtOpening.current = place;
  };
  const jump = (action: () => void) => {
    action();
    goToTop();
  };
  const measureZone = ({ nativeEvent }: LayoutChangeEvent) => setZoneHeight(nativeEvent.layout.height);
  const mysteryActions = meditation === null ? MYSTERY_ACTIONS : MEDITATION_ACTIONS;

  return (
    <Screen>
      <BelowStatusBar>
        <PageHeader title={hasMysteries ? 'Le chapelet' : MERCY_NAME} onBack={goBack}>
          <FavouriteHeart id={hasMysteries ? series : 'mercy'} />
          <RoundButton icon="settings" label="Mystères et réglages du chapelet" onPress={openMysteries} />
        </PageHeader>
        <View testID="rosary-zone" style={styles.fill} onLayout={measureZone}>
          <ScrollView
            ref={scrollRef}
            {...scrollGuard}
            style={styles.fill}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {isFirst && hasMysteries && (
              <Chips
                label="Mystères"
                choices={SERIES_CHOICES}
                value={series}
                onChange={rosary.changeSeries}
              />
            )}
            {/* La même vue pour le mystère et pour les grains : le lecteur d'écran y reste posé. */}
            <View
              ref={pageRef}
              {...gestures}
              accessible
              accessibilityRole="button"
              accessibilityLabel={place}
              accessibilityActions={isMystery ? mysteryActions : BEAD_ACTIONS}
              onAccessibilityAction={act}
              style={styles.content}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={styles.content}
              >
                {isMystery ? (
                  <MysteryView series={series} decade={step.decade} meditation={meditation} layout={layout} />
                ) : (
                  <StepView
                    bead={step.bead}
                    words={describeRosaryStep(step, hasMysteries ? series : null, voice)}
                    passages={settings.showRosaryText ? passages : null}
                    layout={layout}
                  />
                )}
              </View>
            </View>
          </ScrollView>
          <FooterFade />
        </View>
      </BelowStatusBar>
      <RosaryFooter
        nextLabel={isMystery ? BEGIN_DECADE : isLast ? 'Terminer' : 'Suivant'}
        isNextWide={isMystery}
        hasPrevious={!isFirst}
        onPrevious={() => press(-1)}
        onNext={isLast ? finish : () => press(1)}
      />
      <MysteriesSheet
        visible={sheet === 'mysteries'}
        series={hasMysteries ? series : null}
        decade={step.decade}
        hasFrench={voice.rosary !== null}
        onClose={() => setSheet(null)}
        onClosed={noteClosed}
        onChangeSeries={(changed) => jump(() => rosary.changeSeries(changed))}
        onChangeForm={(changed) => jump(() => rosary.changeForm(changed))}
        onGoToDecade={(decade) => jump(() => rosary.goToDecade(decade))}
        onRestart={() => jump(rosary.restart)}
        onOpenTextSettings={() => setSheet('toText')}
      />
      <TextSettingsSheet visible={sheet === 'text'} onClose={() => setSheet(null)} />
    </Screen>
  );
}

/** Le cœur : garde ce chapelet parmi les favoris. */
function FavouriteHeart({ id }: { readonly id: MysterySeries | 'mercy' }) {
  const { isKept, toggle } = useFavourite({ kind: 'rosary', id });
  return <RoundButton icon="heart" label="Favori" isActive={isKept} onPress={toggle} />;
}

/** Textes du pas en cours : la méditation d'un mystère, si l'app l'a, ou les prières à dire. */
function useStepTexts({ progress: { step, series }, voice }: RosarySession) {
  const { state } = useContentState();
  const { settings } = useSettings();
  if (state.status !== 'ready') throw new Error('Chapelet : la base de contenu n’est pas prête.');
  if (step.kind === 'prayer') {
    const { texts } = state.content;
    return { meditation: null, passages: buildStepPassages(step, { texts, settings, voice, series }) };
  }
  const mystery = findMysteryText({ voice, series }, step.decade);
  return { meditation: mystery === null ? null : buildMeditation(mystery), passages: [] };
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
});
