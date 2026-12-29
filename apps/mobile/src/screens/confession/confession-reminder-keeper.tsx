import { useEffect } from 'react';
import { useDiary } from '../../companion/use-diary';
import { useLibraryState } from '../../library/library-context';
import { todayInPhoneTimeZone } from '../../liturgy/day-view';
import { notificationPort } from '../../reminders/notification-port';
import { postConfessionReminders, readTimeZone } from '../../reminders/phone-reminders';
import { useChurchDirectory, useChurchPlace } from '../churches/use-churches';
import { keepUp } from '../reminders/keep-up';
import { planConfessionReminders } from './reminder-words';

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Tient les rappels de confession du téléphone d'accord avec le choix du lecteur. « Effacer mes données » les ôte par le
 * même chemin. Ne dessine rien.
 */
export function ConfessionReminderKeeper() {
  const { reminder } = useDiary();
  return reminder.isOn ? <LitReminder /> : <NoReminder />;
}

/** Éteint, ou effacé : le téléphone n'en garde aucun. Un refus se réessaie : un rappel éteint ne doit plus sonner. */
function NoReminder() {
  useEffect(() => {
    let isDone = false;
    return keepUp(async () => {
      if (!isDone) isDone = await postConfessionReminders(() => Promise.resolve([]));
    });
  }, []);
  return null;
}

/** Allumé : refait à l'ouverture, chaque jour, après un voyage, et dès que le rythme, le lieu ou les églises changent. */
function LitReminder() {
  const { reminder, onlyTraditional } = useDiary();
  const directory = useChurchDirectory();
  const place = useChurchPlace();
  // La bibliothèque arrive : les rappels déjà posés restent en attendant, avec leur église. Un discret n'en nomme pas.
  const isWaiting = useLibraryState().state.status === 'installing' && reminder.wording === 'named';
  useEffect(() => {
    if (isWaiting) return;
    let done = '';
    return keepUp(async () => {
      const now = new Date();
      // L'autorisation peut venir des réglages du téléphone, app ouverte.
      const isAllowed = await notificationPort.isAllowed().catch(() => false);
      const moment = `${todayInPhoneTimeZone(now)} ${readTimeZone()} ${isAllowed}`;
      if (moment === done) return;
      done = moment;
      const choice = { directory, place, onlyTraditional };
      const isPosted = await postConfessionReminders(() =>
        planConfessionReminders(reminder, choice, now, pause),
      );
      if (!isPosted && done === moment) done = '';
    });
  }, [reminder, directory, place, onlyTraditional, isWaiting]);
  return null;
}
