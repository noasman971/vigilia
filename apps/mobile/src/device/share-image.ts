/** Envoi d'une image par la feuille de partage du téléphone. */
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** Dossier à part dans le cache : la copie d'avant s'en va à chaque envoi. */
const openCopies = () => new Directory(Paths.cache, 'images');

/**
 * @param name Nom du fichier, avec son extension.
 * @param base64 Image PNG.
 * @throws Si le fichier ne s'écrit pas, ou si la feuille ne s'ouvre pas.
 */
export async function shareImage(name: string, base64: string): Promise<void> {
  const copies = openCopies();
  if (copies.exists) copies.delete();
  copies.create();
  const file = new File(copies, name);
  file.write(base64, { encoding: 'base64' });
  await shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
}
