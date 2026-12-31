import { useCallback, useMemo, useRef } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import type { PageScroll } from '../ui/page';
import { listeningPlayer } from './device-player';
import { findFollowOffset } from './follow-page';

/**
 * La page suit la phrase lue. Un doigt qui la fait défiler l'en délivre, jusqu'à la prochaine commande.
 * @param isStill Vrai : la page ne bouge pas d'elle-même (lecteur d'écran).
 */
export function usePageFollower(isStill: boolean) {
  const { duration } = useAppTheme();
  const isAnimated = duration.page > 0;
  const page = useRef<ScrollViewInstance | null>(null);
  const offset = useRef(0);
  /** Commande pendant laquelle la personne a fait défiler la page. */
  const freedAt = useRef<number | null>(null);
  const scroll = useMemo<PageScroll>(
    () => ({
      attach: (next) => {
        page.current = next;
        offset.current = 0;
        // Le chapitre suivant est une page neuve : elle suit de nouveau la voix.
        if (next !== null) freedAt.current = null;
      },
      onScroll: ({ nativeEvent }) => void (offset.current = nativeEvent.contentOffset.y),
      onScrollBeginDrag: () => void (freedAt.current = listeningPlayer.getState().commands),
    }),
    [],
  );
  const follow = useCallback(
    (y: number) => {
      if (isStill || freedAt.current === listeningPlayer.getState().commands) return;
      page.current?.measureInWindow((_x, top, _width, height) => {
        const wanted = findFollowOffset({ top, height, offset: offset.current }, y);
        if (wanted !== null) page.current?.scrollTo({ y: wanted, animated: isAnimated });
      });
    },
    [isStill, isAnimated],
  );
  return { scroll, follow };
}
