import { useSettings } from '../../preferences/settings-context';
import { describeReadingColumn, type ReadingColumn } from '../../reading/reading-column';
import { useAppTheme } from '../../theme/app-theme';

/** Colonne de lecture de cet écran, la même que celle de `ReadingPage`. */
export function useReadingColumn(): ReadingColumn {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  return describeReadingColumn(shape, settings);
}
