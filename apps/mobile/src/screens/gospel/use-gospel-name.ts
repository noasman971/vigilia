import { useDayWords } from '../../companion/use-texts';
import { useContentState } from '../../content/content-context';
import { useEngine } from '../../liturgy/engine-context';
import { describeGospelPlace, matchGospel } from '../../liturgy/gospel-name';
import { readToday } from '../today/today-content';

/** « Saint Luc 2, 33-40 », ou `null` : un jour sans évangile à part. */
export function useGospelName(date: string): string | null {
  const engine = useEngine();
  const { state } = useContentState();
  const words = useDayWords();
  if (state.status !== 'ready') return null;
  const latin = readToday(engine, state.content.data, date)?.gospelReference ?? null;
  return (matchGospel(words?.gospels[date], latin) ?? describeGospelPlace(latin))?.reference ?? null;
}
