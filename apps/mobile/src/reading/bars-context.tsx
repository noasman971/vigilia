/** Les barres de l'app (onglets, rangée de lecture) : une seule position, suivie par toutes. */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import { useScreenReader } from '../accessibility/use-screen-reader';
import { describeTiming } from '../light/motion';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { nextBarsState, restartBars, type BarsState } from './bars-state';
import { ReadingRowPresenceProvider } from './reading-row-presence';

export type Bars = {
  /** 0 : barres en place. 1 : barres effacées. Entre les deux pendant le mouvement. */
  readonly hidden: SharedValue<number>;
  /** Retient les barres (feuille ouverte…) ; rend de quoi les relâcher. `reason` sert au débogage. */
  lock(reason: string): () => void;
  /** Rappelle les barres. */
  show(): void;
};

/** Pour la page de lecture seulement : ses gestes effacent et rappellent les barres. */
export type ReadingBars = Bars & {
  /** Worklet : suit le défilement. */
  follow(y: number, isFrozen: boolean): void;
  /** Efface ou rappelle les barres (touche sur le texte). */
  toggle(): void;
};

const BarsContext = createContext<ReadingBars | null>(null);

/** À poser au-dessus des écrans et de la barre d'onglets, sous `SettingsProvider` et `AppThemeProvider`. */
export function BarsProvider({ children }: { readonly children: ReactNode }) {
  const { settings } = useSettings();
  const { duration } = useAppTheme();
  const isScreenReaderOn = useScreenReader();
  const [locks, setLocks] = useState<readonly symbol[]>([]);
  const hidden = useSharedValue(0);
  const state = useSharedValue<BarsState>(restartBars(false));
  const isLocked = useSharedValue(true);

  // Fonctions stables : les écrans les mettent dans les dépendances de leurs effets.
  const slide = useCallback(
    (isHidden: boolean) => {
      'worklet';
      hidden.set(withTiming(isHidden ? 1 : 0, describeTiming(duration.medium)));
    },
    [hidden, duration.medium],
  );
  const move = useCallback(
    (isHidden: boolean) => {
      'worklet';
      if (state.get().hidden === isHidden) return;
      state.set(restartBars(isHidden));
      slide(isHidden);
    },
    [state, slide],
  );
  const show = useCallback(() => scheduleOnUI(move, false), [move]);
  const toggle = useCallback(() => {
    scheduleOnUI(() => {
      'worklet';
      move(!state.get().hidden && !isLocked.get());
    });
  }, [move, state, isLocked]);
  const follow = useCallback(
    (y: number, isFrozen: boolean) => {
      'worklet';
      const wasHidden = state.get().hidden;
      const next = nextBarsState(state.get(), y, isFrozen, isLocked.get());
      state.set(next);
      if (next.hidden !== wasHidden) slide(next.hidden);
    },
    [state, isLocked, slide],
  );
  const lock = useCallback((reason: string) => {
    const key = Symbol(reason);
    setLocks((current) => [...current, key]);
    return () => setLocks((current) => current.filter((other) => other !== key));
  }, []);

  // Effacées, les barres seraient introuvables pour un lecteur d'écran ou un interrupteur.
  const mustStay = isScreenReaderOn || settings.bars === 'stay' || locks.length > 0;
  useEffect(() => {
    scheduleOnUI(() => {
      'worklet';
      isLocked.set(mustStay);
      if (mustStay) move(false);
    });
  }, [mustStay, move, isLocked]);

  return (
    <BarsContext.Provider value={{ hidden, lock, show, follow, toggle }}>
      <ReadingRowPresenceProvider>{children}</ReadingRowPresenceProvider>
    </BarsContext.Provider>
  );
}

/** Position des barres, et de quoi les retenir ou les rappeler. */
export function useBars(): Bars {
  return useReadingBars();
}

/** Les barres, vues de la page de lecture. */
export function useReadingBars(): ReadingBars {
  const bars = useContext(BarsContext);
  if (bars === null) throw new Error('useBars : BarsProvider manque au-dessus de ce composant.');
  return bars;
}
