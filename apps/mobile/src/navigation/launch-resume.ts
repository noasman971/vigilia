/**
 * Lancement de l'app : un rappel touché ouvre son écran ; sinon, la messe, l'office ou le chapelet quitté il y a peu se
 * rouvre au même endroit. Le tout avant même la première image. L'app ouverte par un lien suit le lien.
 */
import { preferences } from '../preferences/store';
import { notificationPort } from '../reminders/notification-port';
import { findReminderAddress } from '../reminders/reminder-target';
import { takeLatestPlace } from './latest-place';
import type { LaunchResume } from './launch-address';

let isTaken = false;
/** Ce que le routeur laisse à l'accueil le soin de rouvrir. */
let leftToHome: LaunchResume | null = null;

/** Écran du rappel qui vient d'ouvrir l'app. Le téléphone l'oublie : l'ouverture suivante n'y revient pas. */
function takeTouchedReminder(): LaunchResume | null {
  try {
    const touched = notificationPort.takeOpening();
    return touched === null ? null : { kind: 'reminder', address: findReminderAddress(touched) };
  } catch (error) {
    console.warn('Rappel touché illisible.', error);
    return null;
  }
}

function takeRecentPlace(): LaunchResume | null {
  try {
    return takeLatestPlace(preferences, new Date());
  } catch (error) {
    console.warn('Place non reprise.', error);
    return null;
  }
}

/**
 * Ce qui s'ouvre au lancement, ou `null`. Une seule réponse par lancement : ensuite, l'onglet « Aujourd'hui »
 * montre Aujourd'hui. Ne lève jamais d'erreur : le routeur attend cette réponse pour ouvrir l'app.
 */
export function takeLaunchResume(): LaunchResume | null {
  if (isTaken) {
    const left = leftToHome;
    leftToHome = null;
    return left;
  }
  isTaken = true;
  // Lue même après un rappel : les places périmées s'effacent au passage.
  const place = takeRecentPlace();
  return takeTouchedReminder() ?? place;
}

/** Rend ce qui vient d'être pris : l'accueil le prendra à son tour, et le rouvrira par-dessus lui. */
export function leaveToHome(resumed: LaunchResume): void {
  leftToHome = resumed;
}
