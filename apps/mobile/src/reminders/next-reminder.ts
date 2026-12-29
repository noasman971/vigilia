/** Le prochain rappel à sonner, parmi ceux que le téléphone garde. Pur. */
import { addDays } from '../liturgy/day-view.ts';
import type { PostedReminder } from './reminder-post.ts';
import { compareWallMoments, readWallMoment, type WallMoment } from './wall-time.ts';

export type NextReminder = { readonly reminder: PostedReminder; readonly date: string };

/** Son jour ; celui de chaque jour sonne aujourd'hui si son heure est à venir, sinon demain. */
function findDate({ date, time }: PostedReminder, now: WallMoment): string {
  if (date !== null) return date;
  return compareWallMoments({ date: now.date, time }, now) > 0 ? now.date : addDays(now.date, 1);
}

/** @param reminders Rappels voulus, allumés et à venir (`listPrayerReminders`). */
export function findNextReminder(reminders: readonly PostedReminder[], now: Date): NextReminder | null {
  const moment = readWallMoment(now);
  const [next] = reminders
    .map((reminder) => ({ reminder, date: findDate(reminder, moment) }))
    .sort((first, second) =>
      compareWallMoments(
        { date: first.date, time: first.reminder.time },
        { date: second.date, time: second.reminder.time },
      ),
    );
  return next ?? null;
}
