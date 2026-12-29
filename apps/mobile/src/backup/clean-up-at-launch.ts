/** Ménage de l'ouverture de l'app : ce qui ne sert plus ne reste pas sur le téléphone. */
import { removeSharedImages } from '../device/share-image.ts';
import { takeCurrentNovenas } from '../devotions/stored-novenas.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import type { BackupPort } from './backup-port.ts';

/** Essaie, et note un refus : le reste du ménage se fait quand même. */
function attempt(remove: () => void, refusal: string): void {
  try {
    remove();
  } catch (error) {
    console.warn(refusal, error);
  }
}

/**
 * Efface les neuvaines finies, et les copies d'une sauvegarde ou d'une image déjà partagées. Un échec est noté, sans plus : le ménage se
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
  attempt(() => port.removeCopies(), 'Copie de sauvegarde non ôtée.');
  attempt(removeSharedImages, 'Image partagée non ôtée.');
}
