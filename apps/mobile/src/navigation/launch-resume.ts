/**
 * Lancement de l'app : la messe, l'office ou le chapelet quitté il y a peu se rouvre au même endroit, avant même la première
 * image. L'app ouverte par un lien suit le lien.
 */
import { preferences } from '../preferences/store';
import { takeLatestPlace } from './latest-place';
import type { LaunchResume } from './launch-address';

let isTaken = false;
/** Ce que le routeur laisse à l'accueil le soin de rouvrir. */
let leftToHome: LaunchResume | null = null;

/**
 * Ce qui se rouvre au lancement, ou `null`. Une seule réponse par lancement : ensuite, l'onglet « Aujourd'hui »
 * montre Aujourd'hui. Ne lève jamais d'erreur : le routeur attend cette réponse pour ouvrir l'app.
 */
export function takeLaunchResume(): LaunchResume | null {
  if (isTaken) {
    const left = leftToHome;
    leftToHome = null;
    return left;
  }
  isTaken = true;
  try {
    return takeLatestPlace(preferences, new Date());
  } catch (error) {
    console.warn('Place non reprise.', error);
    return null;
  }
}

/** Rend ce qui vient d'être pris : l'accueil le prendra à son tour, et le rouvrira par-dessus lui. */
export function leaveToHome(resumed: LaunchResume): void {
  leftToHome = resumed;
}
