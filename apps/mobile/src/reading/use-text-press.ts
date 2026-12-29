import { useRef } from 'react';
import type { GestureResponderEvent, ViewProps } from 'react-native';

/** Au-delà de cette distance, en dp, le doigt a glissé : ce n'est plus une touche. */
const PRESS_SLOP = 10;
/** Au-delà de cette durée, en millisecondes, le pouce s'est posé : ce n'est plus une touche. */
const LONGEST_PRESS_MS = 500;

/** Gestes d'un bloc de texte. */
export type TextPressHandlers = Required<
  Pick<ViewProps, 'onStartShouldSetResponder' | 'onResponderGrant' | 'onResponderRelease'>
>;

const takeTouch = () => true;

/**
 * Touche sur le texte, prise par chaque bloc et jamais par une vue autour du défilement : sur Android, la vue
 * qui tient le geste l'intercepte avant ses enfants, et la page ne défilerait plus. Dès que la page défile, le
 * défilement reprend le geste au bloc. Un bouton ou un lien du texte, plus profond, passe avant.
 */
export function useTextPress(onPress: () => void): TextPressHandlers {
  const start = useRef({ x: 0, y: 0, time: 0 });
  return {
    onStartShouldSetResponder: takeTouch,
    onResponderGrant: ({ nativeEvent }: GestureResponderEvent) => {
      start.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, time: nativeEvent.timestamp };
    },
    onResponderRelease: ({ nativeEvent }: GestureResponderEvent) => {
      const { x, y, time } = start.current;
      const hasSlipped = Math.hypot(nativeEvent.pageX - x, nativeEvent.pageY - y) > PRESS_SLOP;
      const isRested = nativeEvent.timestamp - time > LONGEST_PRESS_MS;
      if (!hasSlipped && !isRested) onPress();
    },
  };
}
