import { describeReminder } from '../../companion/confession-reminder';
import { useDiary } from '../../companion/use-diary';
import { readWallMoment } from '../../reminders/wall-time';
import { useMinute } from '../churches/use-churches';
import { useIsAllowed } from './use-is-allowed';

/** Allumé dans l'app, il ne sonnera pas : la ligne n'annonce pas de prochain rappel. */
export const BLOCKED_REMINDER = 'Bloqué par votre téléphone';

/** « Chaque mois. Prochain : samedi 2 janvier », pour la ligne qui mène au rappel. */
export function useReminderWords(whenOff = 'Choisir un rythme'): string {
  const { reminder } = useDiary();
  const { isAllowed } = useIsAllowed(reminder.isOn);
  const now = readWallMoment(useMinute());
  return reminder.isOn && !isAllowed ? BLOCKED_REMINDER : describeReminder(reminder, now, whenOff);
}
