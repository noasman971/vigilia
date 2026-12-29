import { backupPort } from '../../backup/backup-port';

/**
 * Ôte la copie d'une sauvegarde envoyée à une autre app : elle porte l'examen et le cahier en clair, si la personne les y a
 * mis. Un échec est noté, sans plus : le retour suivant dans l'app, ou son ouverture, réessaiera.
 */
export function removeBackupCopies(): void {
  try {
    backupPort.removeCopies();
  } catch (error) {
    console.warn('Copie de sauvegarde non ôtée.', error);
  }
}
