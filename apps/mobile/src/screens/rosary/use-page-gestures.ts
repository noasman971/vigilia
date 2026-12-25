import { useRef } from 'react';
import type { GestureResponderEvent, ViewProps } from 'react-native';
import { isBounce, readPageGesture } from './page-gesture';

/** Gestes de la page. À poser sur le contenu du défilement, jamais sur une vue autour de lui. */
export type PageGestures = Required<
  Pick<ViewProps, 'onStartShouldSetResponder' | 'onResponderGrant' | 'onResponderRelease'>
>;

const takeTouch = () => true;

/**
 * Toute la page avance ; glisser recule. Une vue autour du défilement qui tiendrait le geste l'intercepterait sur
 * Android, et la page ne défilerait plus. Dès que la page défile, le défilement reprend le geste.
 */
export function usePageGestures(onMove: (direction: 1 | -1) => void): PageGestures {
  const start = useRef({ x: 0, y: 0 });
  const lastMove = useRef<number | null>(null);
  return {
    onStartShouldSetResponder: takeTouch,
    onResponderGrant: ({ nativeEvent }: GestureResponderEvent) => {
      start.current = { x: nativeEvent.pageX, y: nativeEvent.pageY };
    },
    onResponderRelease: ({ nativeEvent }: GestureResponderEvent) => {
      const { pageX, pageY, timestamp } = nativeEvent;
      const direction = readPageGesture(start.current, { x: pageX, y: pageY });
      if (direction === null || isBounce(lastMove.current, timestamp)) return;
      lastMove.current = timestamp;
      onMove(direction);
    },
  };
}
