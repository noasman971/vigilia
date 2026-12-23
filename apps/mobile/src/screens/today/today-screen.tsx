import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type LayoutRectangle } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useContentState, type ContentState } from '../../content/content-context';
import { DayLamp } from '../../light/day-lamp';
import { selectLampColor } from '../../liturgy/color-lines';
import type { DayView } from '../../liturgy/day-view';
import { useEngine } from '../../liturgy/engine-context';
import { useToday } from '../../liturgy/use-today';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Button } from '../../ui/button';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { PreviousVersionNotice } from '../installation/previous-version-notice';
import { FeastDay } from './feast-day';
import { OrdinaryDay } from './ordinary-day';
import { readToday, type TodayContent } from './today-content';
import { measureSearchDistance, resolveFeastMargin } from './today-sizes';
import { TopActions } from './top-actions';

/** Aujourd'hui : un jour ordinaire, ou la page de titre d'un dimanche ou d'une fête. */
export function TodayScreen() {
  const { state } = useContentState();
  // Le temps de l'installation, l'app montre son écran d'installation ; ici, seulement le fond.
  return <Screen>{state.status === 'ready' && <TodayPage state={state} />}</Screen>;
}

function TodayPage({ state }: { readonly state: Extract<ContentState, { status: 'ready' }> }) {
  const engine = useEngine();
  const date = useToday();
  const today = readToday(engine, state.content.data, date);
  // Un nouveau jour repart du haut de la page.
  return <ScrolledDay key={date} today={today} hasNotice={state.keptPreviousVersion} />;
}

type ScrolledDayProps = {
  /** `null` : le jour ne se calcule pas. */
  readonly today: TodayContent | null;
  /** Encart en tête : les nouveaux textes n'ont pas pu être installés. */
  readonly hasNotice: boolean;
};

/**
 * La lumière dessous, le texte par-dessus. Le texte s'arrête sous la barre d'état ; la lumière, elle, monte
 * jusqu'en haut de l'écran.
 */
function ScrolledDay({ today, hasNotice }: ScrolledDayProps) {
  const { shape } = useAppTheme();
  const { top } = useSafeAreaInsets();
  const { tabSpace } = useBottomSpace();
  const scrollY = useSharedValue(0);
  const followScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });
  // Place de la page dans ce qui défile ; avant la première mesure, tout l'écran.
  const [page, setPage] = useState<Pick<LayoutRectangle, 'y' | 'height'>>({
    y: 0,
    height: shape.height - top,
  });
  const measurePage = ({ nativeEvent }: LayoutChangeEvent) => setPage(nativeEvent.layout);
  // L'encart pousse la page entière, lampe comprise : elle garde alors, sous lui, la place de la barre d'état.
  const pageTop = hasNotice ? top : 0;
  const lampFrame = { top: pageTop + page.y, height: page.height + top - pageTop };
  return (
    <>
      {today !== null && (
        <LightUnderText scrollY={scrollY} frame={lampFrame}>
          <TodayLamp day={today.day} />
        </LightUnderText>
      )}
      <BelowStatusBar>
        <Animated.ScrollView
          onScroll={followScroll}
          scrollEventThrottle={1}
          contentContainerStyle={styles.page}
        >
          {hasNotice && (
            <View style={styles.notice}>
              <PreviousVersionNotice />
            </View>
          )}
          <View
            onLayout={measurePage}
            style={[styles.page, { paddingTop: pageTop + SPACE[3], paddingBottom: tabSpace }]}
          >
            {today === null ? <TodayFailure /> : <TodayView content={today} />}
          </View>
        </Animated.ScrollView>
      </BelowStatusBar>
    </>
  );
}

type LightUnderTextProps = {
  readonly scrollY: SharedValue<number>;
  /** Place de la page, en haut de l'écran compris. */
  readonly frame: { readonly top: number; readonly height: number };
  readonly children: ReactNode;
};

/**
 * Couche de la lampe, hors du défilement pour ne pas s'arrêter net sous la barre d'état. Elle suit pourtant le
 * texte, comme dans la maquette C, où la lampe est dans la page (`.jour-lampe`) : elle éclaire la date et la
 * fête, et s'en va avec elles. Immobile, celle d'une fête passerait derrière les lignes qui montent.
 */
function LightUnderText({ scrollY, frame, children }: LightUnderTextProps) {
  const withText = useAnimatedStyle(() => ({ transform: [{ translateY: -scrollY.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.light, frame, withText]}>
      {children}
    </Animated.View>
  );
}

function TodayLamp({ day }: { readonly day: DayView }) {
  const { shape } = useAppTheme();
  const color = selectLampColor(day);
  if (color === null) return null;
  if (!day.isFeast) return <DayLamp color={color} placement="thread" />;
  return <DayLamp color={color} placement="center" inkDistance={measureSearchDistance(shape)} />;
}

function TodayView({ content }: { readonly content: TodayContent }) {
  const { shape, margins } = useAppTheme();
  const { isFeast } = content.day;
  return (
    <>
      <TopActions textInset={isFeast ? resolveFeastMargin(shape) : margins.rail + margins.margin} />
      {isFeast ? <FeastDay content={content} /> : <OrdinaryDay content={content} />}
    </>
  );
}

/** Le calcul du jour a échoué : le reste de l'app reste à portée. */
function TodayFailure() {
  const { margins } = useAppTheme();
  const router = useRouter();
  return (
    <>
      <TopActions textInset={margins.margin} />
      <View style={[styles.failure, { paddingHorizontal: margins.margin }]}>
        <AppText type="part" heading>
          Aujourd’hui
        </AppText>
        <AppText type="ui">Nous n’avons pas pu préparer ce jour.</AppText>
        <Button label="Ouvrir le calendrier" onPress={() => router.navigate('/calendrier')} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  light: { position: 'absolute', left: 0, right: 0 },
  notice: { paddingTop: SPACE[3] },
  // Au moins la hauteur de l'écran : les blocs d'un jour ordinaire se posent en bas.
  page: { flexGrow: 1 },
  failure: { gap: SPACE[4], paddingTop: SPACE[10] },
});
