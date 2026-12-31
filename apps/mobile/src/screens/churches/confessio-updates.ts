import type { ConfessioDocument } from '../../churches/church-types';
import {
  fetchUpdate,
  keepUpdate,
  readKeptUpdate,
  type ConfessioUpdate,
} from '../../churches/confessio-update';
import { preferences } from '../../preferences/store';
import { followTimes } from './church-updates';

/** Horaires de Confessio reçus depuis le relevé. */
export const { useUpdate: useConfessioUpdate, useRefresh: useConfessioRefresh } = followTimes<
  ConfessioDocument,
  ConfessioUpdate
>({
  name: 'churches/confessio',
  readKept: (document) => readKeptUpdate(preferences, document),
  fetch: fetchUpdate,
  keep: (update) => void keepUpdate(preferences, update),
});
