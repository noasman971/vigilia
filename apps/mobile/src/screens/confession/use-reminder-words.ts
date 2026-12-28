import { describeReminder } from '../../companion/confession-reminder';
import { useDiary } from '../../companion/use-diary';
import { readWallMoment } from '../../reminders/wall-time';
import { useMinute } from '../churches/use-churches';

/** « Chaque mois. Prochain : samedi 2 janvier », pour la ligne qui mène au rappel. */
export function useReminderWords(whenOff = 'Choisir un rythme'): string {
  const { reminder } = useDiary();
  return describeReminder(reminder, readWallMoment(useMinute()), whenOff);
}
