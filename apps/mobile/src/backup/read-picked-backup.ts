/** Lecture d'un fichier choisi par la personne. Module pur, le fichier en argument. */
import type { StoredList } from '../preferences/stored-json.ts';
import { isBackupTooLarge, readBackup, type BackupReading } from './backup-file.ts';

/** Fichier que la personne vient de choisir. */
export type PickedFile = {
  /** Taille en octets ; `null` si le téléphone ne la donne pas. */
  readonly byteCount: number | null;
  readText(): Promise<string>;
  /** Ôte la copie que le téléphone a faite pour l'app, s'il en a fait une. Jamais le fichier de la personne. */
  discardCopy(): void;
};

/**
 * Contrôle le fichier et en lit le contenu. Trop grand, il n'est pas lu.
 * @throws Si le téléphone ne peut pas l'ouvrir : il est peut-être bon, l'app ne doit pas dire le contraire.
 */
export async function readPickedBackup<Novena>(
  file: PickedFile,
  readNovenas: (stored: unknown) => StoredList<Novena>,
): Promise<BackupReading<Novena>> {
  try {
    if (isBackupTooLarge(file.byteCount)) return { kind: 'refused', reason: 'too-large' };
    return readBackup(await file.readText(), readNovenas);
  } finally {
    file.discardCopy();
  }
}
