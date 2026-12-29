/** Envoi d'une image par la feuille de partage du téléphone. */
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** Dossier à part dans le cache : un verset choisi y reste lisible, la copie s'en va donc à chaque occasion. */
const openCopies = () => new Directory(Paths.cache, 'images');

/**
 * Ôte la dernière image envoyée : à l'envoi suivant, à l'ouverture de l'app et à « Effacer mes données ».
 * @throws Si le téléphone refuse.
 */
export function removeSharedImages(): void {
  const copies = openCopies();
  if (copies.exists) copies.delete();
}

/**
 * @param name Nom du fichier, avec son extension.
 * @param base64 Image PNG.
 * @throws Si le fichier ne s'écrit pas, ou si la feuille ne s'ouvre pas.
 */
export async function shareImage(name: string, base64: string): Promise<void> {
  removeSharedImages();
  const copies = openCopies();
  copies.create();
  const file = new File(copies, name);
  file.write(base64, { encoding: 'base64' });
  await shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
}
