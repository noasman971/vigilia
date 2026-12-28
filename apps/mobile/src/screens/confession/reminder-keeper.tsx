import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';
import { useDiary } from '../../companion/use-diary';
import { useLibraryState } from '../../library/library-context';
import { todayInPhoneTimeZone } from '../../liturgy/day-view';
import { notificationPort } from '../../reminders/notification-port';
import { createQueue, postReminders, type PostedReminder } from '../../reminders/reminder-post';
import { useChurchDirectory, useChurchPlace } from '../churches/use-churches';
import { planConfessionReminders, REMINDER_PREFIX } from './reminder-words';

const inTurn = createQueue();
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const readTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const post = (plan: () => Promise<readonly PostedReminder[]>) =>
  inTurn(async () => postReminders(notificationPort, REMINDER_PREFIX, await plan(), readTimeZone())).catch(
    (error: unknown) => console.warn('Rappels non mis à jour.', error),
  );

/**
 * Tient les rappels du téléphone d'accord avec le choix du lecteur, et ouvre « Confession » quand il en touche un.
 * « Effacer mes données » les ôte par le même chemin. Ne dessine rien.
 */
export function ReminderKeeper() {
  const router = useRouter();
  const { reminder } = useDiary();
  const open = useEffectEvent((id: string) => {
    if (id.startsWith(REMINDER_PREFIX)) router.navigate('/confession');
  });
  useEffect(() => notificationPort.listenToOpening((id) => open(id)), []);
  return reminder.isOn ? <LitReminder /> : <NoReminder />;
}

/** Éteint, ou effacé : le téléphone n'en garde aucun. */
function NoReminder() {
  useEffect(() => void post(() => Promise.resolve([])), []);
  return null;
}

/** Allumé : refait à l'ouverture, chaque jour, après un voyage, et dès que le rythme, le lieu ou les églises changent. */
function LitReminder() {
  const { reminder, onlyTraditional } = useDiary();
  const directory = useChurchDirectory();
  const place = useChurchPlace();
  // La bibliothèque arrive : les rappels déjà posés restent en attendant, avec leur église.
  const isWaiting = useLibraryState().state.status === 'installing';
  useEffect(() => {
    if (isWaiting) return;
    let done = '';
    const keep = async () => {
      const now = new Date();
      // L'autorisation peut venir des réglages du téléphone, app ouverte.
      const isAllowed = await notificationPort.isAllowed().catch(() => false);
      const moment = `${todayInPhoneTimeZone(now)} ${readTimeZone()} ${isAllowed}`;
      if (moment === done) return;
      done = moment;
      void post(() => planConfessionReminders(reminder, { directory, place, onlyTraditional }, now, pause));
    };
    void keep();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void keep();
    });
    return () => subscription.remove();
  }, [reminder, directory, place, onlyTraditional, isWaiting]);
  return null;
}
