/** Presse-papiers : l'app y écrit, et ne le lit jamais. Seul fichier qui touche `expo-clipboard`. */
import { setStringAsync } from 'expo-clipboard';

/** @returns Faux si le téléphone n'a pas pu copier. */
export async function copyText(text: string): Promise<boolean> {
  try {
    return await setStringAsync(text);
  } catch (error) {
    console.warn('Copie impossible.', error);
    return false;
  }
}
