import { useDayWords } from '../../companion/use-texts';
import { useContentState } from '../../content/content-context';
import { useEngine } from '../../liturgy/engine-context';
import { describeGospelPlace } from '../../liturgy/gospel-name';
import { readToday } from '../today/today-content';

/** « Saint Luc 2, 33-40 », ou `null` : sans les textes français, ou un jour sans évangile à part. */
export function useGospelName(date: string): string | null {
  const engine = useEngine();
  const { state } = useContentState();
  const words = useDayWords();
  if (words === null || state.status !== 'ready') return null;
  const known = words.gospels[date]?.reference;
  if (known !== undefined) return known;
  const today = readToday(engine, state.content.data, date);
  return describeGospelPlace(today?.gospelReference ?? null)?.reference ?? null;
}
