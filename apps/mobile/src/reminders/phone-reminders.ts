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

/** Rappels des prières et des neuvaines à confier au téléphone, d'après ce qu'il garde des choix de la personne. */
const readWanted = () =>
  listPrayerReminders(loadReminders(preferences).settings, loadNovenas(preferences), new Date());

/**
 * Refait les rappels des prières et des neuvaines d'après ce que le téléphone garde. À appeler après chaque changement,
 * restauration ou effacement ; `ReminderKeeper` le fait à chaque ouverture et à chaque retour de l'app.
 * @returns Faux si le téléphone n'a pas suivi : refait au retour suivant.
 */
export const syncPrayerReminders = (): Promise<boolean> =>
  postPrayerReminders(() => Promise.resolve(readWanted()));

/**
 * Après une restauration : les rappels revenus sonnent sur ce téléphone, qui n'a peut-être jamais été consulté. Rien ne se
 * demande s'il n'en revient aucun.
 * @param hasConfession Vrai si le rappel de confession est allumé : le sien se refait à part.
 */
export async function resumeReminders(hasConfession: boolean): Promise<void> {
  if (hasConfession || readWanted().length > 0) {
    await notificationPort
      .askPermission()
      .catch((error: unknown) => console.warn('Autorisation non demandée.', error));
  }
  await syncPrayerReminders();
}

/**
 * Ôte du téléphone tous les rappels de l'app, après l'effacement des données.
 * @returns Faux s'il en garde : `ReminderKeeper` recommence à chaque retour, et l'écran doit le dire.
 */
export async function withdrawReminders(): Promise<boolean> {
  const none = () => Promise.resolve([]);
  const answers = await Promise.all([postPrayerReminders(none), postConfessionReminders(none)]);
  return answers.every((isDone) => isDone);
}
