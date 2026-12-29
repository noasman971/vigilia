import type { Novena } from '../../devotions/novena';
import { findNextReminder, type NextReminder } from '../../reminders/next-reminder';
import { listPrayerReminders } from '../../reminders/prayer-reminders';
import { useReminders } from '../../reminders/use-reminders';
import { useMinute } from '../churches/use-churches';

/** Le prochain rappel d'une prière ou d'une neuvaine, revu à chaque minute ; `null` : aucun n'est allumé. */
export function useNextReminder(novenas: readonly Novena[]): NextReminder | null {
  const settings = useReminders();
  const now = useMinute();
  return findNextReminder(listPrayerReminders(settings, novenas, now), now);
}
