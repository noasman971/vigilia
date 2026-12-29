import { useRef, useState } from 'react';
import type { GestureResponderEvent, ScrollViewProps, ViewProps } from 'react-native';
import { isBounce, isSideways, readPageGesture } from './page-gesture';

/** Gestes de la page. À poser sur le contenu du défilement, jamais sur une vue autour de lui. */
export type PageGestures = Required<
  Pick<
    ViewProps,
    | 'onStartShouldSetResponder'
    | 'onResponderGrant'
    | 'onResponderMove'
    | 'onResponderRelease'
    | 'onResponderTerminate'
  >
>;

/** À poser sur le défilement lui-même. */
export type ScrollGuard = Pick<ScrollViewProps, 'scrollEnabled' | 'onScroll' | 'scrollEventThrottle'>;

/** Un doigt posé si peu de temps après un mouvement de la page l'arrête : il n'avance pas. */
const REST_MS = 120;

const takeTouch = () => true;

/**
 * Toute la page avance ; glisser recule. Une vue autour du défilement qui tiendrait le geste l'intercepterait sur
 * Android, et la page ne défilerait plus. Dès que la page défile, le défilement reprend le geste ; et un geste pendant
 * lequel elle a bougé, ou qui l'arrête, n'avance jamais d'un grain.
 *
 * Un glissement de côté bloque le défilement le temps du geste : sans cela, un pouce qui descend un peu le lui rendrait.
 */
export function usePageGestures(onMove: (direction: 1 | -1) => void): {
  readonly gestures: PageGestures;
  readonly scrollGuard: ScrollGuard;
} {
  const start = useRef({ x: 0, y: 0, at: 0, stopsScroll: false });
  const lastMove = useRef<number | null>(null);
  const scrolledAt = useRef(0);
  const [isSwiping, setSwiping] = useState(false);
  const readPoint = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => ({ x: pageX, y: pageY });
  const gestures: PageGestures = {
    onStartShouldSetResponder: takeTouch,
    onResponderGrant: (event) => {
      const at = Date.now();
      start.current = { ...readPoint(event), at, stopsScroll: at - scrolledAt.current < REST_MS };
    },
    onResponderMove: (event) => {
      if (!isSwiping && isSideways(start.current, readPoint(event))) setSwiping(true);
    },
    onResponderRelease: (event) => {
      setSwiping(false);
      const { at, stopsScroll } = start.current;
      if (stopsScroll || scrolledAt.current >= at) return;
      const direction = readPageGesture(start.current, readPoint(event));
      const { timestamp } = event.nativeEvent;
      if (direction === null || isBounce(lastMove.current, timestamp)) return;
      lastMove.current = timestamp;
      onMove(direction);
    },
    onResponderTerminate: () => setSwiping(false),
  };
  const onScroll = () => {
    scrolledAt.current = Date.now();
  };
  return { gestures, scrollGuard: { scrollEnabled: !isSwiping, onScroll, scrollEventThrottle: 16 } };
}
