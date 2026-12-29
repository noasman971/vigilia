import { useWindowDimensions } from 'react-native';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import type { TitleFit } from '../ui/title-size';
import { describeReadingColumn, type ReadingColumn } from './reading-column';

/** Colonne de lecture de cet écran, la même que celle de `ReadingPage`. */
export function useReadingColumn(): ReadingColumn {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  return describeReadingColumn(shape, settings);
}

/** Titre à poser dans la colonne de lecture. */
export function useTitleFit(title: string): TitleFit {
  const { columnWidth } = useReadingColumn();
  const { scale: density } = useWindowDimensions();
  return { title, columnWidth, density };
}
