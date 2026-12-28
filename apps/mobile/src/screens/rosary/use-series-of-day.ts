import { selectSeriesOfDay } from '../../devotions/rosary-days';
import type { MysterySeries } from '../../devotions/rosary-steps';
import { useTodayView } from '../../liturgy/use-today-view';
import { useSettings } from '../../preferences/settings-context';

/** Série du jour ; joyeuse si le jour ne se calcule pas : la première du Rosaire. */
export function useSeriesOfDay(): MysterySeries {
  const { day } = useTodayView();
  const { showLuminousMysteries } = useSettings().settings;
  return day === null ? 'joyful' : selectSeriesOfDay(day, showLuminousMysteries);
}
