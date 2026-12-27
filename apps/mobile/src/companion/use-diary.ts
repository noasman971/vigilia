import { useSyncExternalStore } from 'react';
import { preferences } from '../preferences/store';
import { readStoredJson, writeStoredJson } from '../preferences/stored-json';
import { DIARY_KEY, parseDiary, type Diary } from './diary';

const load = () => parseDiary(readStoredJson(preferences, DIARY_KEY));
const listeners = new Set<() => void>();
let diary = load();

function publish(next: Diary) {
  diary = next;
  for (const listener of listeners) listener();
}

/** @returns Faux si le changement n'a pas pu être gardé : il ne vaut alors que cette fois. */
export function changeDiary(edit: (diary: Diary) => Diary): boolean {
  const next = edit(diary);
  if (next === diary) return true;
  const isKept = writeStoredJson(preferences, DIARY_KEY, next);
  publish(next);
  return isKept;
}

/** Relit l'enregistrement, après un effacement ou une restauration. */
export const reloadDiary = (): void => publish(load());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Examen, cahier, lectio et commentaire choisi ; `changeDiary` les change. */
export const useDiary = (): Diary => useSyncExternalStore(subscribe, () => diary);
