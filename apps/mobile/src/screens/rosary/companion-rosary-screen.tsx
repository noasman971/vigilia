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
import { PrayerWords, TwoTongues } from '../../companion/prayer-words';
import { findPrayer, type CompanionMystery, type Rosaries, type RosaryBeadStep } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import { vibrateForPrayer } from '../../device/haptics';
import { MARIAN } from '../../devotions/rosary-forms';
import { forgetRosaryPlace, saveRosaryPlace, takeResumableRosaryPlace } from '../../devotions/rosary-place';
import { DECADES, MYSTERY_SERIES } from '../../devotions/rosary-steps';
import { Engraving } from '../../gravures/engraving';
import { PageTabs } from '../../navigation/page-tabs';
import { useGoBack } from '../../navigation/use-go-back';
import { useFavourite } from '../../personal/use-personal';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { Fade } from '../../ui/fade';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { Chips, PillButton, RoundButton } from '../../ui/pills';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { drawBeads } from './companion-ring';
import {
  COMPANION_SERIES,
  listLitBeads,
  openCompanionRosary,
  readChain,
  selectBeadVibration,
  speakBeadStep,
  type CompanionPlace,
} from './companion-steps';
import { selectMysteryPicture, SERIES_INKS } from './mystery-pictures';
import { isBounce } from './page-gesture';
import { RingView } from './ring-view';
import { FooterFade, RosaryFooter } from './rosary-footer';
import type { RosaryRequest } from './rosary-request';
import { SERIES_LABELS } from './rosary-words';
import { usePageGestures } from './use-page-gestures';
import { useSeriesOfDay } from './use-series-of-day';

/** Chapelet dessiné de la maquette, en dp ; et la gravure d'un mystère. */
const RING_HEIGHT = 317;
const PICTURE_RATIO = 390 / 260;
const FADE_START = 0.6;

const SERIES_CHOICES = COMPANION_SERIES.map((value) => ({ value, label: SERIES_LABELS[value] }));
const ALL_CHOICES = MYSTERY_SERIES.map((value) => ({ value, label: SERIES_LABELS[value] }));

const ACTIONS = [
  { name: 'activate', label: 'Grain suivant' },
  { name: 'previous', label: 'Grain précédent' },
] as const;

type CompanionRosaryScreenProps = { readonly request: RosaryRequest; readonly rosaries: Rosaries };

/** Chapelet : les grains, ce qu'on dit en latin et en français, et la méditation de chaque mystère. */
export function CompanionRosaryScreen({ request, rosaries }: CompanionRosaryScreenProps) {
  const { settings } = useSettings();
  const seriesOfDay = useSeriesOfDay();
  const [opened] = useState(() =>
    openCompanionRosary(
      rosaries,
      request,
      seriesOfDay,
      settings.resumeReading ? takeResumableRosaryPlace(preferences, Date.now()) : null,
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
  const [place, setPlace] = useState(opened);
  const { settings } = useSettings();
  const goBack = useGoBack();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const movedAt = useRef<number | null>(null);
  const { rosary, series } = place;
  const chain = readChain(place);
  const step = chain.steps[place.step];
  const isLast = place.step === chain.steps.length - 1;
  useScreenAwake(settings.keepAwake, 'chapelet');

  const goTo = (next: CompanionPlace) => {
    setPlace(next);
    // À chaque grain : une app que le téléphone arrête ne prévient pas.
    if (settings.resumeReading) {
      saveRosaryPlace(preferences, {
        ...{ rosary: next.rosary.id, series: next.series, step: next.step, savedAt: Date.now() },
      });
    }
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  const move = (direction: 1 | -1) => {
    const reached = chain.steps[place.step + direction];
    if (reached === undefined) return;
    movedAt.current = Date.now();
    goTo({ ...place, step: place.step + direction });
    if (direction === 1 && settings.rosaryVibration) vibrateForPrayer(selectBeadVibration(chain, reached));
    announce(speakBeadStep(reached));
  };
  // Un doigt qui rebondit ne passe pas deux grains, et ne ferme pas l'écran.
  const isTooSoon = () => isBounce(movedAt.current, Date.now());
  const press = (direction: 1 | -1) => {
    if (!isTooSoon()) move(direction);
  };
  const finish = () => {
    if (isTooSoon()) return;
    forgetRosaryPlace(preferences);
    goBack();
  };
  const { gestures, scrollGuard } = usePageGestures(move);
  const act = ({ nativeEvent }: AccessibilityActionEvent) =>
    move(nativeEvent.actionName === 'previous' ? -1 : 1);
  if (step === undefined) return null;
  const { mystery } = step;
  const meditation = mystery === null ? undefined : rosaries.mysteries[series]?.[mystery];

  return (
    <Screen>
      <BelowStatusBar>
        <PageHeader title={rosary.title} onBack={goBack}>
          <FavouriteHeart id={`chapelet/${rosary.id}`} />
        </PageHeader>
        <View style={styles.fill}>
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
                choices={series === 'luminous' ? ALL_CHOICES : SERIES_CHOICES}
                value={series}
                onChange={(changed) => goTo({ rosary, series: changed, step: 0 })}
              />
            )}
            <View {...gestures} style={styles.content}>
              {meditation === undefined || mystery === null ? (
                <BeadPage
                  step={step}
                  ring={
                    <RingView
                      drawing={drawBeads(chain.beads, rosary.pendant, listLitBeads(chain.steps, place.step))}
                      count={step.count}
                      height={RING_HEIGHT}
                    />
                  }
                  onAct={act}
                />
              ) : (
                <MysteryPage step={step} mystery={meditation} series={series} rank={mystery} onAct={act} />
              )}
            </View>
          </ScrollView>
          <FooterFade />
        </View>
        <RosaryFooter
          nextLabel={mystery !== null ? 'Prier la dizaine' : isLast ? 'Terminer' : 'Suivant'}
          isNextWide={mystery !== null}
          hasPrevious={place.step > 0}
          onPrevious={() => press(-1)}
          onNext={isLast ? finish : () => press(1)}
        />
      </BelowStatusBar>
      <PageTabs />
    </Screen>
  );
}

function FavouriteHeart({ id }: { readonly id: string }) {
  const { isKept, toggle } = useFavourite({ kind: 'companion', id });
  return <RoundButton icon="heart" label="Favori" isActive={isKept} onPress={toggle} />;
}

type StepHeadProps = {
  readonly step: RosaryBeadStep;
  readonly onAct: (event: AccessibilityActionEvent) => void;
};

/** Nom du pas et sa place. Le lecteur d'écran y avance d'un grain à l'autre. */
function StepHead({ step, onAct }: StepHeadProps) {
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={speakBeadStep(step)}
      accessibilityActions={ACTIONS}
      onAccessibilityAction={onAct}
      style={styles.head}
    >
      <AppText type="part" style={styles.centered}>
        {step.title}
      </AppText>
      {step.place !== '' && (
        <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
          {step.place}
        </AppText>
      )}
    </View>
  );
}

type BeadPageProps = StepHeadProps & { readonly ring: React.ReactNode };

function BeadPage({ step, ring, onAct }: BeadPageProps) {
  const devotions = useDevotions();
  const { settings } = useSettings();
  const { prayers, title } = step;
  return (
    <>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.ring}>
        {ring}
      </View>
      <StepHead step={step} onAct={onAct} />
      {settings.showRosaryText && (
        <View style={styles.prayers}>
          {prayers.map((id) => {
            const prayer = findPrayer(devotions, id);
            if (prayer === null) return <PrayerWords key={id} text={id} />;
            const isNamed = prayer.title === title || prayers.length === 1;
            return (
              <View key={id} style={styles.prayer}>
                {!isNamed && (
                  <AppText type="ui" family={FONT.titleSemiBold} heading>
                    {prayer.title}
                  </AppText>
                )}
                <TwoTongues latin={prayer.latin} french={prayer.french} />
              </View>
            );
          })}
        </View>
      )}
    </>
  );
}

type MysteryPageProps = StepHeadProps & {
  readonly mystery: CompanionMystery;
  readonly series: CompanionPlace['series'];
  /** De 0 à 4. */
  readonly rank: number;
};

/** À chaque mystère : sa gravure, l'Évangile, puis la méditation. */
function MysteryPage({ step, mystery, series, rank, onAct }: MysteryPageProps) {
  const { name, colors } = useAppTheme();
  const { ink } = useSectionGround(SERIES_INKS[series]);
  const { passage, reference, paragraphs } = mystery;
  return (
    <>
      {name !== 'church' && (
        <View>
          <Engraving
            name={selectMysteryPicture(series, DECADES[rank] ?? 1)}
            ink={ink}
            ratio={PICTURE_RATIO}
            focus={[50, 0]}
          />
          <Fade color={colors.background} from={FADE_START} style={styles.fade} />
        </View>
      )}
      <StepHead step={step} onAct={onAct} />
      <View style={styles.meditation}>
        {passage.length > 0 && (
          <View style={[styles.passage, { borderColor: colors.rubric }]}>
            {passage.map((text) => (
              <PrayerWords key={text} text={text} isItalic />
            ))}
            <AppText type="small" family={FONT.text} tone="inkSoft">
              {reference}
            </AppText>
          </View>
        )}
        {paragraphs.length > 0 && (
          <AppText type="ui" family={FONT.titleSemiBold} heading style={styles.meditationTitle}>
            Méditation
          </AppText>
        )}
        {paragraphs.map((text) => (
          <PrayerWords key={text} text={text} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  ring: { alignItems: 'center', paddingBottom: SPACE[3] },
  head: { paddingHorizontal: SPACE[5], paddingTop: SPACE[1] },
  centered: { textAlign: 'center' },
  prayers: { gap: SPACE[4], paddingHorizontal: SPACE[5] + 2, paddingTop: SPACE[4], paddingBottom: SPACE[8] },
  prayer: { gap: SPACE[2] },
  fade: { bottom: -1 },
  missing: { alignItems: 'flex-start', paddingHorizontal: SPACE[5] },
  meditation: {
    gap: SPACE[3],
    paddingHorizontal: SPACE[5] + 2,
    paddingTop: SPACE[4],
    paddingBottom: SPACE[8],
  },
  passage: { gap: SPACE[2], borderLeftWidth: STROKE.medium, paddingLeft: SPACE[4], paddingBottom: 2 },
  meditationTitle: { paddingTop: SPACE[3] },
});
