import { useSyncExternalStore } from 'react';
import type { VaultProtection } from '../confession/vault-port';
import { preferences } from '../preferences/store';
import type { Diary } from './diary';
import { createDiaryStore, type DiaryTrouble } from './diary-store';
import { createDiaryVault } from './diary-vault';

let onTrouble: (trouble: DiaryTrouble) => void = () => {};

/** Dit ce qui n'a pas pu être gardé. Un seul écouteur : `DiaryKeeper`. */
export function listenToDiaryTrouble(listener: (trouble: DiaryTrouble) => void): () => void {
  onTrouble = listener;
  return () => void (onTrouble = () => {});
}

/** Un seul par app : le coffre fait une chose à la fois. */
const vault = createDiaryVault();
const store = createDiaryStore(preferences, vault, (trouble) => onTrouble(trouble));

/** Ce qui garde l'examen et le cahier sur ce téléphone : à dire à la personne si ce n'est pas une vraie clé. */
export const readDiaryProtection = (): VaultProtection => vault.protection;

/**
 * Change `Diary` (`DiaryStore.change`). Le changement peut se rejouer : dire l'état voulu, et tirer un identifiant avant.
 * @returns Faux s'il est refusé, ou si un réglage n'a pas pu être gardé : il ne vaut alors que cette fois.
 */
export const changeDiary = store.change;

/** Ouvre le coffre, ou finit ce qui a échoué. */
export const openDiary = store.open;

/** Relit tout, coffre compris, après une restauration. */
export const reloadDiary = store.reload;

/** Efface le coffre, puis ce que `clearRest` vide. */
export const eraseDiary = store.erase;

/** Pourquoi l'examen et le cahier ne s'ouvrent pas, ou ne sont pas gardés ; `null` si tout va. */
export const readDiaryTrouble = store.getTrouble;
export const useDiaryTrouble = (): DiaryTrouble | null =>
  useSyncExternalStore(store.subscribe, store.getTrouble);

/** Examen, cahier, lectio et commentaire choisi ; `changeDiary` les change. */
export const useDiary = (): Diary => useSyncExternalStore(store.subscribe, store.getDiary);
