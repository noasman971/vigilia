import Animated, {
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { describeTiming } from '../light/motion';
import { useAppTheme } from '../theme/app-theme';
import { useReadingBars } from './bars-context';
import { RETURN_SCREENS } from './jump-history';
import { READING_LINE, THREAD_TOP, findMarkIndex, interpolateLamp, type ThreadTrace } from './thread-trace';

/** Mesures que le défilement relit à chaque image, sans repasser par React. */
export type ScrollMeasures = {
  readonly markTops: readonly number[];
  readonly trace: ThreadTrace;
  readonly viewportHeight: number;
  readonly maxScroll: number;
};

/** Arrivée d'un saut : le repère demandé reste le bon, même s'il ne peut pas monter jusqu'à la ligne lue. */
type Arrival = { readonly markIndex: number; readonly y: number };

type ReadingScrollEvents = {
  /** Le repère lu a changé. */
  readonly onMark: (markIndex: number) => void;
  /** Le doigt reprend la page. */
  readonly onDrag: () => void;
  /** La page est immobile depuis un moment, ou depuis la fin d'un `goTo`, même s'il ne l'a pas fait bouger. */
  readonly onRest: (arrivalIndex: number | null) => void;
  /** On entre dans les trois écrans autour de la dernière arrivée, ou on en sort. */
  readonly onReturnRange: (isNear: boolean) => void;
};

/** Le défilement compte encore comme « arrivé » à cette distance. */
const ARRIVAL_TOLERANCE = 6;
/** Après un saut ou une ligne remise en place, la page bouge sans que les barres s'en mêlent. */
const FREEZE_MS = 350;
/** Immobilité après laquelle le lieu lu est relevé. */
const REST_MS = 400;

/**
 * Défilement d'une page de lecture. Tout se passe sur le fil d'interface, dans la même image que le doigt ;
 * React n'est prévenu qu'au changement de repère et à l'arrêt.
 */
export function useReadingScroll({ onMark, onDrag, onRest, onReturnRange }: ReadingScrollEvents) {
  const { follow: moveBars } = useReadingBars();
  const { duration } = useAppTheme();
  const timing = describeTiming(duration.medium);
  const scrollRef = useAnimatedRef<typeof Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const lampY = useSharedValue(THREAD_TOP);
  const measures = useSharedValue<ScrollMeasures | null>(null);
  const markIndex = useSharedValue(-1);
  const arrival = useSharedValue<Arrival | null>(null);
  const frozenUntil = useSharedValue(0);
  const restTimer = useSharedValue<ReturnType<typeof setTimeout> | null>(null);
  const returnArrival = useSharedValue<number | null>(null);
  const isReturnNear = useSharedValue(false);

  /** Pose la lampe et le repère pour un défilement. */
  const light = (y: number) => {
    'worklet';
    const page = measures.get();
    if (page === null || page.markTops.length === 0) return;
    const reached = arrival.get();
    const isArrived = reached !== null && Math.abs(y - reached.y) < ARRIVAL_TOLERANCE;
    if (!isArrived) arrival.set(null);
    // La lampe suit exactement le doigt ; elle ne glisse qu'après un saut.
    const place = interpolateLamp(y / page.maxScroll, page.trace);
    lampY.set(isArrived ? withTiming(place, timing) : place);
    const index = isArrived
      ? reached.markIndex
      : findMarkIndex(y + page.viewportHeight * READING_LINE, page.markTops);
    if (index === markIndex.get()) return;
    markIndex.set(index);
    scheduleOnRN(onMark, index);
  };

  const watchReturn = (y: number) => {
    'worklet';
    const from = returnArrival.get();
    const page = measures.get();
    const isNear =
      from !== null && page !== null && Math.abs(y - from) < page.viewportHeight * RETURN_SCREENS;
    if (isNear === isReturnNear.get()) return;
    isReturnNear.set(isNear);
    scheduleOnRN(onReturnRange, isNear);
  };

  const watchRest = () => {
    'worklet';
    const running = restTimer.get();
    if (running !== null) clearTimeout(running);
    restTimer.set(
      setTimeout(() => {
        'worklet';
        restTimer.set(null);
        scheduleOnRN(onRest, arrival.get()?.markIndex ?? null);
      }, REST_MS),
    );
  };

  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: () => {
      scheduleOnRN(onDrag);
      // Au bord de la page, un geste ne la fait pas défiler : aucun autre événement ne redonnerait la ligne lue.
      watchRest();
    },
    onScroll: (event) => {
      const { y } = event.contentOffset;
      scrollY.set(y);
      light(y);
      moveBars(y, performance.now() <= frozenUntil.get());
      watchReturn(y);
      watchRest();
    },
  });

  return {
    scrollRef,
    scrollY,
    lampY,
    onScroll,
    /** Donne les mesures d'une page qui vient d'être mise en page. */
    applyMeasures: (next: ScrollMeasures) => {
      scheduleOnUI(() => {
        'worklet';
        measures.set(next);
        // Les repères ont pu changer : le prochain est annoncé, même s'il garde son rang.
        markIndex.set(-1);
        light(scrollY.get());
      });
    },
    /** Les barres ne bougent pas pendant que le texte se remet en place. */
    freeze: () => {
      scheduleOnUI(() => {
        'worklet';
        frozenUntil.set(performance.now() + FREEZE_MS);
      });
    },
    /** Va à une hauteur, sans animation. `arrivalIndex` : repère demandé par un saut. */
    goTo: (y: number, arrivalIndex: number | null) => {
      scheduleOnUI(() => {
        'worklet';
        frozenUntil.set(performance.now() + FREEZE_MS);
        arrival.set(arrivalIndex === null ? null : { markIndex: arrivalIndex, y });
        // Dite d'avance : l'événement peut manquer, et la lumière resterait à l'ancienne hauteur.
        scrollY.set(y);
        scrollTo(scrollRef, 0, y, false);
        // Deux parties proches du bas arrivent à la même hauteur : la page ne bouge pas, le repère si.
        light(y);
        watchRest();
      });
    },
    /** Redemande l'arrêt, pour une page qui n'aura peut-être plus à bouger. */
    watchRest: () => {
      scheduleOnUI(watchRest);
    },
    /** Hauteur de la dernière arrivée, d'où se compte « Revenir à » ; `null` : rien à proposer. */
    setReturnArrival: (y: number | null) => {
      scheduleOnUI(() => {
        'worklet';
        returnArrival.set(y);
        isReturnNear.set(y !== null);
      });
    },
  };
}
