import {
  fetchTimes,
  keepTimes,
  readKeptTimes,
  type ParishDocument,
  type ParishUpdate,
} from '../../churches/parish-times';
import { preferences } from '../../preferences/store';
import { followTimes } from './church-updates';

/** Heures lues sur les sites des paroisses, reçues depuis le relevé. */
export const { useUpdate: useParishUpdate, useRefresh: useParishRefresh } = followTimes<
  ParishDocument,
  ParishUpdate
>({
  name: 'churches/paroisses',
  readKept: (document) => readKeptTimes(preferences, document),
  fetch: fetchTimes,
  keep: (update) => void keepTimes(preferences, update),
});
