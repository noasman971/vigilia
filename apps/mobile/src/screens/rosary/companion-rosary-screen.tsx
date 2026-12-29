import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type ScrollViewInstance,
} from 'react-native';
import { announce } from '../../accessibility/announce';
import type { Rosaries } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import { MARIAN } from '../../devotions/rosary-forms';
import { takeResumableRosaryPlace } from '../../devotions/rosary-place';
import { useLibrary } from '../../library/library-context';
import { PageTabs } from '../../navigation/page-tabs';
import { useGoBack } from '../../navigation/use-go-back';
import { useFavourite } from '../../personal/use-personal';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { Chips, PillButton, RoundButton } from '../../ui/pills';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { BeadPage } from './bead-page';
import { openCompanionRosary, type CompanionPlace } from './companion-steps';
import { DecadeMeditation } from './decade-meditation';
import { hasMeditation, MysteryPage, speakMeditation } from './mystery-page';
import { FooterFade, RosaryFooter } from './rosary-footer';
import { describeRosaryLayout } from './rosary-layout';
import { readRosaryPrayer, speakRosaryPrayer, splitRosary } from './rosary-prayers';
import type { RosaryRequest } from './rosary-request';
import { listSeriesChoices } from './rosary-words';
import { useCompanionRosary } from './use-companion-rosary';
import { usePageGestures } from './use-page-gestures';
import { useSeriesOfDay } from './use-series-of-day';

/** Zone entre l'en-tête et les boutons, en part de l'écran, avant sa mesure. */
const EXPECTED_ZONE_SHARE = 0.6;

type CompanionRosaryScreenProps = { readonly request: RosaryRequest; readonly rosaries: Rosaries };

/** Chapelet : une prière à la fois, en latin et en français, et la méditation de chaque mystère. */
export function CompanionRosaryScreen({ request, rosaries }: CompanionRosaryScreenProps) {
  const { settings } = useSettings();
  const devotions = useDevotions();
  const seriesOfDay = useSeriesOfDay();
  const [opened] = useState(() =>
    openCompanionRosary(
      { ...rosaries, rosaries: rosaries.rosaries.map((rosary) => splitRosary(rosary, devotions)) },
      request,
      {
        ...{ seriesOfDay, showsLuminous: settings.showLuminousMysteries },
        left: settings.resumeReading ? takeResumableRosaryPlace(preferences, Date.now()) : null,
      },
    ),
  );
  if (opened === null) return <MissingRosary />;
  return <OpenRosary opened={opened} rosaries={rosaries} />;
}

function MissingRosary() {
  const router = useRouter();
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Chapelet" />}>
      <PageText>Ce chapelet n’est pas dans cette version de l’app.</PageText>
      <View style={styles.missing}>
        <PillButton label="Prier le chapelet du jour" onPress={() => router.replace('/chapelet')} />
      </View>
    </ScrollPage>
  );
}

type OpenRosaryProps = { readonly opened: CompanionPlace; readonly rosaries: Rosaries };

function OpenRosary({ opened, rosaries }: OpenRosaryProps) {
  const { settings } = useSettings();
  const { shape, name: themeName } = useAppTheme();
  const goBack = useGoBack();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [zoneHeight, setZoneHeight] = useState<number | null>(null);
  const [isMeditationOpen, setMeditationOpen] = useState(false);
  const goToTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });
  const { place, chain, mystery, decadeMystery, move, press, changeSeries, finish } = useCompanionRosary(
    opened,
    rosaries,
    goToTop,
  );
  const { rosary, series } = place;
  const step = chain.steps[place.step];
  const prayer = useStepPrayer(step?.prayers[0]);
  const { gestures, scrollGuard } = usePageGestures(move);
  useScreenAwake(settings.keepAwake, 'chapelet');
  if (step === undefined) return null;

  const isMystery = step.mystery !== null;
  const isLast = place.step === chain.steps.length - 1;
  const layout = describeRosaryLayout(shape, zoneHeight ?? shape.height * EXPECTED_ZONE_SHARE, {
    hasText: settings.showRosaryText,
    hasPicture: themeName !== 'church',
    hasMeditation: mystery !== null && hasMeditation(mystery),
  });
  const act = ({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
    if (actionName === 'activate') move(1);
    if (actionName === 'previous') move(-1);
    if (actionName !== 'read') return;
    if (mystery !== null) announce(speakMeditation(mystery));
    else if (prayer !== null) announce(speakRosaryPrayer(prayer, settings.language));
  };

  return (
    <Screen>
      <BelowStatusBar>
        <PageHeader title={rosary.title} onBack={goBack}>
          <FavouriteHeart id={`chapelet/${rosary.id}`} />
        </PageHeader>
        <View
          testID="rosary-zone"
          style={styles.fill}
          onLayout={({ nativeEvent }) => setZoneHeight(nativeEvent.layout.height)}
        >
          <ScrollView
            ref={scrollRef}
            {...scrollGuard}
            style={styles.fill}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {rosary.id === MARIAN && place.step === 0 && (
              <Chips
                label="Mystères"
                choices={listSeriesChoices(settings.showLuminousMysteries)}
                value={series}
                onChange={changeSeries}
              />
            )}
            <View {...gestures} style={styles.content}>
              {step.mystery !== null && mystery !== null ? (
                <MysteryPage rank={step.mystery} {...{ step, mystery, series, layout }} onAct={act} />
              ) : (
                <BeadPage
                  rank={place.step}
                  pendant={rosary.pendant}
                  {...{ chain, step, prayer, layout }}
                  onAct={act}
                >
                  {decadeMystery !== null && hasMeditation(decadeMystery) && (
                    <DecadeMeditation
                      mystery={decadeMystery}
                      width={layout.columnWidth}
                      isOpen={isMeditationOpen}
                      onToggle={() => setMeditationOpen(!isMeditationOpen)}
                    />
                  )}
                </BeadPage>
              )}
            </View>
          </ScrollView>
          <FooterFade />
        </View>
        <RosaryFooter
          nextLabel={isMystery ? 'Prier la dizaine' : isLast ? 'Terminer' : 'Suivant'}
          isNextWide={isMystery}
          hasPrevious={place.step > 0}
          onPrevious={() => press(-1)}
          onNext={isLast ? () => finish(goBack) : () => press(1)}
        />
      </BelowStatusBar>
      <PageTabs />
    </Screen>
  );
}

/** Texte de la prière d'un pas, ou `null` si le pas ou l'app n'en a pas. */
function useStepPrayer(said: string | undefined) {
  const devotions = useDevotions();
  const rosary = useLibrary()?.rosary ?? null;
  if (said === undefined) return null;
  const prayer = readRosaryPrayer(said, devotions, rosary);
  return prayer.latin === '' && prayer.french === '' ? null : prayer;
}

function FavouriteHeart({ id }: { readonly id: string }) {
  const { isKept, toggle } = useFavourite({ kind: 'companion', id });
  return <RoundButton icon="heart" label="Favori" isActive={isKept} onPress={toggle} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  missing: { alignItems: 'flex-start', paddingHorizontal: SPACE[5] },
});
