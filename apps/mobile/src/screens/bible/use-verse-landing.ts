import { useRef } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { SPACE } from '../../theme/tokens';

/** Blanc laissé au-dessus du verset demandé. */
const ROOM_ABOVE = SPACE[10];

/** Amène la page au verset demandé, une seule fois : dès que la liste et le verset ont dit leur place. */
export function useVerseLanding() {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const places = useRef<{ list: number | null; verse: number | null; isDone: boolean }>({
    list: null,
    verse: null,
    isDone: false,
  });
  const note = (place: 'list' | 'verse', top: number) => {
    places.current[place] = top;
    const { list, verse, isDone } = places.current;
    if (isDone || list === null || verse === null) return;
    places.current.isDone = true;
    scrollRef.current?.scrollTo({ y: Math.max(0, list + verse - ROOM_ABOVE), animated: false });
  };
  return {
    scrollRef,
    placeList: (top: number) => note('list', top),
    placeVerse: (top: number) => note('verse', top),
  };
}
