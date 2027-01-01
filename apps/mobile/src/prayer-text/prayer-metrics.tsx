/** Mesures du texte prié, calculées une fois par page et lues par chaque bloc. */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { computePrayerMetrics, type PrayerMetrics } from './prayer-size';

const PrayerMetricsContext = createContext<PrayerMetrics | null>(null);

type PrayerMetricsProviderProps = {
  /** Largeur du texte, en dp. La page pose elle-même les marges (`describeReadingColumn`). */
  readonly columnWidth: number;
  /** Place libre à gauche de la colonne : les signes rouges y pendent. */
  readonly marginIn: number;
  /** Agrandit le corps et l'interligne de cette page (chapelet). `1` au départ : la taille des réglages. */
  readonly sizeRatio?: number;
  readonly children: ReactNode;
};

/** À poser autour des blocs d'une page de lecture. */
export function PrayerMetricsProvider({
  columnWidth,
  marginIn,
  sizeRatio = 1,
  children,
}: PrayerMetricsProviderProps) {
  const { prayerSize, leading } = useSettings().settings;
  const { shape } = useAppTheme();
  const { scale: density } = useWindowDimensions();
  // Le même objet tant que la taille ne change pas : chaque bloc le lit, et un autre réglage redessinerait tous les textes ouverts.
  const metrics = useMemo(
    () =>
      computePrayerMetrics({
        ...{ shape, settings: { prayerSize, leading }, sizeRatio, columnWidth, marginIn, density },
        roundsSizesUp: Platform.OS === 'android',
      }),
    [shape, prayerSize, leading, sizeRatio, columnWidth, marginIn, density],
  );
  return <PrayerMetricsContext.Provider value={metrics}>{children}</PrayerMetricsContext.Provider>;
}

/** Mesures de la page en cours. */
export function usePrayerMetrics(): PrayerMetrics {
  const metrics = useContext(PrayerMetricsContext);
  if (metrics === null)
    throw new Error('usePrayerMetrics : PrayerMetricsProvider manque au-dessus de ce bloc.');
  return metrics;
}
