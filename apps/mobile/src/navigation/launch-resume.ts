/**
 * Lancement de l'app : la messe quittée il y a peu se rouvre à la même ligne, avant même la première image.
 * L'app ouverte par un lien suit le lien.
 */
import { preferences } from '../preferences/store';
import { findResumablePlace } from '../screens/mass/mass-place';
import type { MassAddress } from '../screens/mass/mass-place';

let isTaken = false;

/**
 * Messe à rouvrir au lancement, ou `null`. Une seule réponse par lancement : ensuite, l'onglet « Aujourd'hui »
 * montre Aujourd'hui. Ne lève jamais d'erreur : le routeur attend cette réponse pour ouvrir l'app.
 */
export function takeLaunchResume(): MassAddress | null {
  if (isTaken) return null;
  isTaken = true;
  try {
    return findResumablePlace(preferences, new Date());
  } catch (error) {
    console.warn('Place de lecture non reprise.', error);
    return null;
  }
}
