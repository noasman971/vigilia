// Rappels, position et presse-papiers d'un téléphone simulé.
import type { PositionAnswer } from '../../src/device/position-port';
import type { NotificationPort, PostedReminder } from '../../src/reminders/reminder-post';

const posted = new Map<string, PostedReminder & { readonly signature: string }>();
let onOpening: ((id: string) => void) | null = null;
/** Rappel touché avant que l'app soit là : il l'ouvre. */
let waitingId: string | null = null;

export const phoneAnswers = {
  isAllowed: true,
  position: (): Promise<PositionAnswer> => Promise.resolve({ status: 'unavailable' }),
  copied: '',
};

export const notificationPort: NotificationPort = {
  isAllowed: () => Promise.resolve(phoneAnswers.isAllowed),
  askPermission: () => Promise.resolve(phoneAnswers.isAllowed),
  list: () => Promise.resolve([...posted.values()]),
  post: (reminder, signature) => {
    posted.set(reminder.id, { ...reminder, signature });
    return Promise.resolve();
  },
  cancel: (id) => {
    posted.delete(id);
    return Promise.resolve();
  },
  listenToOpening: (onOpen) => {
    onOpening = onOpen;
    if (waitingId !== null) onOpen(waitingId);
    waitingId = null;
    return () => void (onOpening = null);
  },
};

export const listPosted = (): readonly PostedReminder[] => [...posted.values()];
/** La personne touche un rappel sur l'écran verrouillé, app ouverte ou fermée. */
export function touchReminder(id: string): void {
  if (onOpening === null) waitingId = id;
  else onOpening(id);
}

export function copyText(text: string): Promise<boolean> {
  phoneAnswers.copied = text;
  return Promise.resolve(true);
}
