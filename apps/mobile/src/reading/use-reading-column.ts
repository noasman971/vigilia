import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { describeReadingColumn, type ReadingColumn } from './reading-column';

/** Colonne de lecture de cet écran, la même que celle de `ReadingPage`. */
export function useReadingColumn(): ReadingColumn {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  return describeReadingColumn(shape, settings);
}
