/** Rappels de l'app remis d'accord avec le téléphone : ceux des prières et des neuvaines, et ceux de la confession. */
import { loadNovenas } from '../devotions/stored-novenas';
import { preferences } from '../preferences/store';
import { notificationPort } from './notification-port';
import { listPrayerReminders } from './prayer-reminders';
import { CONFESSION_FAMILY, createPostOffice, PRAYER_FAMILY } from './reminder-post';
import { loadReminders } from './stored-reminders';

/** Fuseau du téléphone. `Date` peut garder l'ancien décalage après un voyage, app ouverte (ADR 0012, 6.3). */
export const readTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

const openCounter = createPostOffice(notificationPort, readTimeZone);

export const postConfessionReminders = openCounter(CONFESSION_FAMILY);
const postPrayerReminders = openCounter(PRAYER_FAMILY);

/**
 * Refait les rappels des prières et des neuvaines d'après ce que le téléphone garde. À appeler après chaque changement,
 * restauration ou effacement ; `ReminderKeeper` le fait à chaque ouverture et à chaque retour de l'app.
 * @returns Faux si le téléphone n'a pas suivi : refait au retour suivant.
 */
export const syncPrayerReminders = (): Promise<boolean> =>
  postPrayerReminders(() =>
    Promise.resolve(
      listPrayerReminders(loadReminders(preferences).settings, loadNovenas(preferences), new Date()),
    ),
  );
