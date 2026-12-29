import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { notificationPort } from '../../reminders/notification-port';
import { syncPrayerReminders } from '../../reminders/phone-reminders';
import { findReminderAddress, type TouchedReminder } from '../../reminders/reminder-target';
import { ConfessionReminderKeeper } from '../confession/confession-reminder-keeper';
import { keepUp } from './keep-up';

/**
 * Tient tous les rappels du téléphone d'accord avec l'app, à l'ouverture et à chaque retour, et ouvre l'écran de celui
 * que la personne touche. Ne dessine rien.
 */
export function ReminderKeeper() {
  const router = useRouter();
  const open = useEffectEvent((touched: TouchedReminder) => router.navigate(findReminderAddress(touched)));
  useEffect(() => {
    // Celui qui ouvre l'app est d'ordinaire déjà pris (`+native-intent.ts`) ; le téléphone peut le donner plus tard.
    const opening = notificationPort.takeOpening();
    if (opening !== null) open(opening);
    return notificationPort.listenToOpening((touched) => open(touched));
  }, []);
  // Sans rien retenir d'un passage à l'autre : une liste que le téléphone a perdue se refait, un échec se répare.
  useEffect(() => keepUp(async () => void (await syncPrayerReminders())), []);
  return <ConfessionReminderKeeper />;
}
