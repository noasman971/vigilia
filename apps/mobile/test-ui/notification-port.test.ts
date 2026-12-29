// Le vrai port des rappels, sur un `expo-notifications` simulé : ce qu'il demande au téléphone, sur les deux systèmes.
import { Platform } from 'react-native';
import type { PostedReminder } from '../src/reminders/reminder-post';

const mockSchedule = jest.fn(async (_request: unknown) => 'id');
const mockCancel = jest.fn(async (_id: string) => undefined);
const mockChannel = jest.fn(async (..._channel: unknown[]) => null);
const mockRequest = jest.fn(async (_request: unknown) => ({ granted: true }));
let mockKnown = { granted: false, canAskAgain: true };
let mockLast: unknown = null;

jest.mock('expo-notifications/build/scheduleNotificationAsync', () => ({
  scheduleNotificationAsync: (request: unknown) => mockSchedule(request),
}));
jest.mock('expo-notifications/build/cancelScheduledNotificationAsync', () => ({
  cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
}));
jest.mock('expo-notifications/build/getAllScheduledNotificationsAsync', () => ({
  getAllScheduledNotificationsAsync: async () => [
    { identifier: 'daily:reminder-1', content: { data: { signature: 'signée' } } },
    { identifier: 'ancienne', content: { data: null } },
  ],
}));
jest.mock('expo-notifications/build/setNotificationChannelAsync', () => ({
  setNotificationChannelAsync: (...channel: unknown[]) => mockChannel(...channel),
}));
jest.mock('expo-notifications/build/NotificationPermissions', () => ({
  getPermissionsAsync: async () => mockKnown,
  requestPermissionsAsync: (request: unknown) => mockRequest(request),
}));
jest.mock('expo-notifications/build/NotificationsHandler', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-notifications/build/NotificationsEmitter', () => ({
  addNotificationResponseReceivedListener: jest.fn(),
  getLastNotificationResponse: () => mockLast,
  clearLastNotificationResponse: () => void (mockLast = null),
}));

const { notificationPort } = jest.requireActual<typeof import('../src/reminders/notification-port')>(
  '../src/reminders/notification-port',
);

const DAILY: PostedReminder = {
  ...{ id: 'daily:reminder-1', date: null, time: { hour: 18, minute: 5 }, title: 'Le titre', body: '' },
  target: { kind: 'angelus' },
};
const NOVENA: PostedReminder = {
  ...{ id: 'novena:n1:2026-12-30', date: '2026-12-30', time: { hour: 20, minute: 0 }, title: 'Le titre' },
  ...{ body: '', target: { kind: 'novena', novena: 'n1' } },
};
const listTriggers = () =>
  mockSchedule.mock.calls.map(([request]) => (request as { trigger: unknown }).trigger);
const setSystem = (os: 'ios' | 'android') => void jest.replaceProperty(Platform, 'OS', os);

beforeEach(() => {
  jest.clearAllMocks();
  mockKnown = { granted: false, canAskAgain: true };
  mockLast = null;
});
afterEach(() => jest.restoreAllMocks());

it('chaque jour : le téléphone répète lui-même, à l’heure de la montre', async () => {
  for (const os of ['ios', 'android'] as const) {
    setSystem(os);
    await notificationPort.post(DAILY, 'signée');
  }
  const trigger = { type: 'daily', hour: 18, minute: 5, channelId: 'reminders' };
  expect(listTriggers()).toEqual([trigger, trigger]);
});

it('un jour de neuvaine : l’heure de la montre sur iPhone, l’instant sur Android', async () => {
  setSystem('ios');
  await notificationPort.post(NOVENA, 'signée');
  setSystem('android');
  await notificationPort.post(NOVENA, 'signée');
  expect(listTriggers()).toEqual([
    { type: 'calendar', year: 2026, month: 12, day: 30, hour: 20, minute: 0, repeats: false },
    { type: 'date', date: new Date(2026, 11, 30, 20), channelId: 'reminders' },
  ]);
});

it('la notification porte son titre, sa page et sa signature, rien de plus', async () => {
  setSystem('ios');
  await notificationPort.post(NOVENA, 'signée');
  expect(mockSchedule.mock.calls[0]?.[0]).toMatchObject({
    identifier: 'novena:n1:2026-12-30',
    content: { title: 'Le titre', body: '', data: { signature: 'signée', target: NOVENA.target } },
  });
  expect(await notificationPort.list()).toEqual([
    { id: 'daily:reminder-1', signature: 'signée' },
    { id: 'ancienne', signature: '' },
  ]);
});

it('l’autorisation : jamais redemandée à qui l’a donnée, ni à qui l’a refusée pour de bon', async () => {
  setSystem('android');
  expect(await notificationPort.askPermission()).toBe(true);
  expect(mockRequest).toHaveBeenCalledTimes(1);
  // Sans canal, Android ne montre pas sa question.
  expect(mockChannel.mock.invocationCallOrder[0]).toBeLessThan(mockRequest.mock.invocationCallOrder[0]!);
  mockKnown = { granted: true, canAskAgain: true };
  expect(await notificationPort.askPermission()).toBe(true);
  mockKnown = { granted: false, canAskAgain: false };
  expect(await notificationPort.askPermission()).toBe(false);
  expect(mockRequest).toHaveBeenCalledTimes(1);
});

it('un rappel touché ne se prend qu’une fois : l’ouverture suivante n’y revient pas', () => {
  const request = { identifier: 'daily:reminder-1', content: { data: { target: { kind: 'angelus' } } } };
  mockLast = { notification: { request } };
  expect(notificationPort.takeOpening()).toEqual({ id: 'daily:reminder-1', target: { kind: 'angelus' } });
  expect(notificationPort.takeOpening()).toBeNull();
});
