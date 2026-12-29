/**
 * Rappels confiés au téléphone. Seul fichier qui touche `expo-notifications` (ADR 0012, section 9).
 *
 * Fonction par fonction, jamais par l'entrée de la bibliothèque : elle démarre l'écoute des notifications à distance,
 * dont l'app ne veut pas. Rien ici ne parle à un serveur.
 */
import { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { getAllScheduledNotificationsAsync } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications/build/NotificationChannelManager.types';
import {
  getPermissionsAsync,
  requestPermissionsAsync,
} from 'expo-notifications/build/NotificationPermissions';
import {
  SchedulableTriggerInputTypes,
  type NotificationResponse,
  type SchedulableNotificationTriggerInput,
} from 'expo-notifications/build/Notifications.types';
import {
  addNotificationResponseReceivedListener,
  clearLastNotificationResponse,
  getLastNotificationResponse,
} from 'expo-notifications/build/NotificationsEmitter';
import { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { setNotificationChannelAsync } from 'expo-notifications/build/setNotificationChannelAsync';
import { Platform } from 'react-native';
import type { NotificationPort, PostedReminder } from './reminder-post';
import type { TouchedReminder } from './reminder-target';
import { toInstant } from './wall-time';

const CHANNEL_ID = 'reminders';

/** Sans canal, Android 13 ne montre pas sa question. Sur un écran verrouillé, il suit le réglage du téléphone. */
const prepareChannel = () =>
  Platform.OS === 'android'
    ? setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Rappels',
        importance: AndroidImportance.DEFAULT,
        lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
        showBadge: false,
      })
    : Promise.resolve(null);

/**
 * Chaque jour : le système répète lui-même, à l'heure de la montre. Un seul jour : Android veut un instant ; iOS, l'heure
 * de la montre, qui reste juste après un voyage.
 */
function describeTrigger({ date, time }: PostedReminder): SchedulableNotificationTriggerInput {
  if (date === null) {
    return { type: SchedulableTriggerInputTypes.DAILY, ...time, channelId: CHANNEL_ID };
  }
  if (Platform.OS === 'android') {
    return {
      type: SchedulableTriggerInputTypes.DATE,
      date: toInstant(date, time),
      channelId: CHANNEL_ID,
    };
  }
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
  return { type: SchedulableTriggerInputTypes.CALENDAR, year, month, day, ...time, repeats: false };
}

/** Rappel touché, oublié aussitôt : sinon, l'ouverture suivante de l'app y reviendrait. */
function take({ notification }: NotificationResponse): TouchedReminder {
  clearLastNotificationResponse();
  const { identifier, content } = notification.request;
  return { id: identifier, target: content.data?.target };
}

export const notificationPort: NotificationPort = {
  isAllowed: async () => (await getPermissionsAsync()).granted,
  async askPermission() {
    await prepareChannel();
    const known = await getPermissionsAsync();
    if (known.granted || !known.canAskAgain) return known.granted;
    const request = { ios: { allowAlert: true, allowSound: true, allowBadge: false } };
    return (await requestPermissionsAsync(request)).granted;
  },
  async list() {
    const requests = await getAllScheduledNotificationsAsync();
    return requests.map(({ identifier, content }) => ({
      id: identifier,
      signature: String(content.data?.signature ?? ''),
    }));
  },
  async post(reminder, signature) {
    await prepareChannel();
    const { id, title, body, target } = reminder;
    await scheduleNotificationAsync({
      identifier: id,
      content: { title, body, data: { signature, target }, sound: 'default' },
      trigger: describeTrigger(reminder),
    });
  },
  cancel: (id) => cancelScheduledNotificationAsync(id),
  takeOpening() {
    const last = getLastNotificationResponse();
    return last === null ? null : take(last);
  },
  listenToOpening(onOpen) {
    // App ouverte : le rappel se montre aussi, sans pastille.
    setNotificationHandler({
      handleNotification: () =>
        Promise.resolve({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
    });
    const subscription = addNotificationResponseReceivedListener((response) => onOpen(take(response)));
    return () => subscription.remove();
  },
};
