/** Fichiers de sauvegarde sur le téléphone : seul fichier qui les écrit, les partage et les fait choisir. */
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';
import type { PickedFile } from './read-picked-backup';

export interface BackupPort {
  /**
   * Écrit le fichier dans le cache de l'app, puis ouvre la feuille de partage du téléphone. Elle ne dit pas si la
   * personne a gardé le fichier. La copie reste : l'app qui reçoit peut encore la lire. `removeCopies` l'ôte plus tard.
   * @throws Si le fichier ne s'écrit pas, ou si la feuille ne s'ouvre pas. La copie, même coupée, est alors ôtée aussitôt.
   */
  share(name: string, text: string): Promise<void>;
  /**
   * Fait choisir un fichier, de n'importe quel type : une app a pu garder la sauvegarde sous un autre.
   * @returns `null` si la personne renonce. `expo-file-system` rend la même réponse si le choix échoue.
   */
  pick(): Promise<PickedFile | null>;
  /** @throws Si le téléphone refuse. */
  removeCopies(): void;
}

/** Dossier à part dans le cache : l'ôter n'emporte rien d'autre. */
const openCopies = () => new Directory(Paths.cache, 'sauvegarde');

function removeCopies(): void {
  const copies = openCopies();
  if (copies.exists) copies.delete();
}

/** Après un échec, la feuille ne s'est pas ouverte : aucune app ne lit la copie, et son texte est en clair. */
function removeFailedCopy(): void {
  try {
    removeCopies();
  } catch (error) {
    // L'ouverture suivante de l'app réessaiera (`clean-up-at-launch.ts`).
    console.warn('Copie de sauvegarde non ôtée.', error);
  }
}

export const backupPort: BackupPort = {
  async share(name, text) {
    removeCopies();
    try {
      const copies = openCopies();
      copies.create({ intermediates: true });
      const file = new File(copies, name);
      file.writeSync(text);
      await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
    } catch (error) {
      removeFailedCopy();
      throw error;
    }
  },
  async pick() {
    const { result: file } = await File.pickFileAsync({});
    if (file === null) return null;
    return {
      // Android répond 0 quand il ne connaît pas la taille.
      byteCount: file.size > 0 ? file.size : null,
      readText: () => file.text(),
      discardCopy() {
        // iOS donne une copie. Android donne le fichier lui-même : l'effacer serait perdre celui de la personne.
        if (Platform.OS !== 'ios') return;
        try {
          file.delete();
        } catch (error) {
          console.warn('Copie du fichier choisi non ôtée.', error);
        }
      },
    };
  },
  removeCopies,
};
