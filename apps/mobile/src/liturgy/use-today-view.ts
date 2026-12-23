import { useContentState } from '../content/content-context';
import { describeDay, type DayView } from './day-view';
import { useEngine } from './engine-context';
import { useToday } from './use-today';

/** Jour liturgique d'aujourd'hui ; `null` s'il ne se calcule pas : l'écran s'ouvre quand même. */
export function useTodayView(): { readonly date: string; readonly day: DayView | null } {
  const engine = useEngine();
  const { state } = useContentState();
  const date = useToday();
  return { date, day: state.status === 'ready' ? tryDescribeDay(engine, state.content.data, date) : null };
}

function tryDescribeDay(...[engine, data, date]: Parameters<typeof describeDay>): DayView | null {
  try {
    return describeDay(engine, data, date);
  } catch (error) {
    console.warn('Jour liturgique non calculé.', error);
    return null;
  }
}
