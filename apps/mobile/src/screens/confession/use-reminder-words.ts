import { describeReminder } from '../../companion/confession-reminder';
import { useDiary } from '../../companion/use-diary';
import { BLOCKED_REMINDER } from '../../reminders/reminder-words';
import { readWallMoment } from '../../reminders/wall-time';
import { useMinute } from '../churches/use-churches';
import { usePermission } from '../reminders/use-permission';

/** « Chaque mois. Prochain : samedi 2 janvier », pour la ligne qui mène au rappel. */
export function useReminderWords(whenOff = 'Choisir un rythme'): string {
  const { reminder } = useDiary();
  const { isAllowed } = usePermission(reminder.isOn);
  const now = readWallMoment(useMinute());
  return reminder.isOn && !isAllowed ? BLOCKED_REMINDER : describeReminder(reminder, now, whenOff);
}
