// Rappels, position et presse-papiers d'un téléphone simulé.
import type { PositionAnswer } from '../../src/device/position-port';
import type { NotificationPort, PostedReminder } from '../../src/reminders/reminder-post';
import type { TouchedReminder } from '../../src/reminders/reminder-target';

const posted = new Map<string, PostedReminder & { readonly signature: string }>();
let onOpening: ((touched: TouchedReminder) => void) | null = null;
/** Rappel touché avant que l'app soit là : il l'ouvre. */
let opening: TouchedReminder | null = null;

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
  takeOpening: () => {
    const touched = opening;
    opening = null;
    return touched;
  },
  listenToOpening: (onOpen) => {
    onOpening = onOpen;
    return () => void (onOpening = null);
  },
};

export const listPosted = (): readonly PostedReminder[] => [...posted.values()];
/** La personne touche un rappel sur l'écran verrouillé, app ouverte ou fermée. */
export function touchReminder(id: string, target: unknown = posted.get(id)?.target): void {
  if (onOpening === null) opening = { id, target };
  else onOpening({ id, target });
}
/** Téléphone sans aucun rappel, qui les autorise. */
export function resetReminders(): void {
  posted.clear();
  opening = null;
  phoneAnswers.isAllowed = true;
}

export function copyText(text: string): Promise<boolean> {
  phoneAnswers.copied = text;
  return Promise.resolve(true);
}
