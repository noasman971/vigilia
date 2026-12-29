/** Fichiers de sauvegarde sur le téléphone : seul fichier qui les écrit, les envoie et les fait choisir. */
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';
import type { PickedFile } from './read-picked-backup';

export interface BackupPort {
  /**
   * Vrai si le fichier peut aller droit dans un dossier du téléphone : sur Android, dont la feuille de partage n'offre
   * parfois que des services en ligne. Celle d'iOS a « Enregistrer dans Fichiers ».
   */
  readonly canSave: boolean;
  /**
   * Fait choisir un dossier, puis y écrit le fichier. Android renomme de lui-même si le nom est pris.
   * @returns Faux si la personne renonce : rien n'est écrit.
   * @throws Si le fichier ne s'écrit pas. Un fichier coupé est alors ôté du dossier.
   */
  save(name: string, text: string): Promise<boolean>;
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
  /**
   * Ôte les copies laissées par `share`. Pendant qu'une feuille de partage est ouverte, elles servent encore : elles partent
   * quand elle se ferme.
   * @throws Si le téléphone refuse.
   */
  removeCopies(): void;
}

/** Dossier à part dans le cache : l'ôter n'emporte rien d'autre. */
const openCopies = () => new Directory(Paths.cache, 'sauvegarde');

function deleteCopies(): void {
  const copies = openCopies();
  if (copies.exists) copies.delete();
}

let isSharing = false;
/** On a voulu ôter les copies pendant un partage : à faire dès qu'il finit. */
let isRemovalDue = false;

function removeCopies(): void {
  if (isSharing) isRemovalDue = true;
  else deleteCopies();
}

/**
 * Dossier « Documents », où s'ouvre le choix. Android 11 et suivants refusent « Téléchargements » et la racine du
 * téléphone ; il le dit lui-même.
 */
const FIRST_FOLDER = 'content://com.android.externalstorage.documents/document/primary%3ADocuments';

/** `null` si la personne renonce : `expo-file-system` lève alors une erreur, à distinguer d'une panne par son code. */
async function pickFolder(): Promise<Directory | null> {
  try {
    return await Directory.pickDirectoryAsync(FIRST_FOLDER);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ERR_PICKER_CANCELLED') return null;
    throw error;
  }
}

/** Un fichier coupé passerait pour une sauvegarde. */
function removeCutFile(file: File): void {
  try {
    file.delete();
  } catch (error) {
    console.warn('Sauvegarde coupée non ôtée.', error);
  }
}

/** Ôte la copie sans faire échouer le partage : son texte est en clair, et plus personne ne l'attend. */
function dropCopy(): void {
  try {
    deleteCopies();
  } catch (error) {
    // Le retour dans l'app et son ouverture réessaieront (`diary-keeper.tsx`, `clean-up-at-launch.ts`).
    console.warn('Copie de sauvegarde non ôtée.', error);
  }
}

export const backupPort: BackupPort = {
  get canSave() {
    return Platform.OS === 'android';
  },
  async save(name, text) {
    const folder = await pickFolder();
    if (folder === null) return false;
    const file = folder.createFile(name, 'application/json');
    try {
      file.writeSync(text);
    } catch (error) {
      removeCutFile(file);
      throw error;
    }
    return true;
  },
  async share(name, text) {
    deleteCopies();
    isSharing = true;
    isRemovalDue = false;
    try {
      const copies = openCopies();
      copies.create({ intermediates: true });
      const file = new File(copies, name);
      file.writeSync(text);
      await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
    } catch (error) {
      // La feuille ne s'est pas ouverte : aucune app ne lit la copie.
      isRemovalDue = true;
      throw error;
    } finally {
      isSharing = false;
      if (isRemovalDue) dropCopy();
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
