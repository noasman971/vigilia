/** Ménage de l'ouverture de l'app : ce qui ne sert plus ne reste pas sur le téléphone. Module pur. */
import { takeCurrentNovenas } from '../devotions/stored-novenas.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import type { BackupPort } from './backup-port.ts';

/**
 * Efface les neuvaines finies, et la copie d'une sauvegarde déjà partagée. Un échec est noté, sans plus : le ménage se
 * refera à l'ouverture suivante. Les places périmées, elles, s'effacent en cherchant laquelle reprendre
 * (`navigation/latest-place.ts`).
 * @param today Jour civil du téléphone.
 */
export function cleanUpAtLaunch(
  store: PreferencesStore,
  port: Pick<BackupPort, 'removeCopies'>,
  today: string,
): void {
  takeCurrentNovenas(store, today);
  try {
    port.removeCopies();
  } catch (error) {
    console.warn('Copie de sauvegarde non ôtée.', error);
  }
}
