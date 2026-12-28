import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import type { HostInstance, ScrollViewInstance } from 'react-native';
import { takeCalendarRequest } from '../../liturgy/chosen-day';
import { useAppTheme } from '../../theme/app-theme';

/** Une fête vient d'être touchée : l'accueil amène son calendrier au milieu de l'écran. */
export function useCalendarRequest() {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const calendarRef = useRef<HostInstance>(null);
  const { shape } = useAppTheme();
  const { height: windowHeight } = shape;
  useFocusEffect(
    useCallback(() => {
      if (!takeCalendarRequest()) return;
      // Revenue en haut, la page donne la place du calendrier depuis le haut de l'écran.
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      const frame = requestAnimationFrame(() =>
        calendarRef.current?.measureInWindow((_x, y, _width, height) =>
          scrollRef.current?.scrollTo({ y: Math.max(0, y - (windowHeight - height) / 2), animated: false }),
        ),
      );
      return () => cancelAnimationFrame(frame);
    }, [windowHeight]),
  );
  return { scrollRef, calendarRef };
}
