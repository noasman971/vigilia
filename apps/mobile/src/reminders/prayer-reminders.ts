/** Rappels des prières et des neuvaines, prêts à confier au téléphone : le plan, puis les mots. Pur. */
import { listNovenaReminders, type Novena } from '../devotions/novena.ts';
import { planReminders } from './plan-reminders.ts';
import { writeReminderTitle } from './reminder-words.ts';
import type { PostedReminder } from './reminder-post.ts';
import { MAX_POSTED_REMINDERS, type ReminderSettings } from './reminders.ts';
import { readWallMoment } from './wall-time.ts';

/** Ceux de chaque jour d'abord, puis ceux des neuvaines, du plus proche au plus lointain. */
export function listPrayerReminders(
  settings: ReminderSettings,
  novenas: readonly Novena[],
  now: Date,
): readonly PostedReminder[] {
  const { toPost } = planReminders({
    now: readWallMoment(now),
    settings,
    dated: novenas.flatMap(listNovenaReminders),
    limit: MAX_POSTED_REMINDERS,
  });
  return toPost.map((planned) => ({
    id: planned.systemId,
    date: planned.kind === 'daily' ? null : planned.date,
    time: planned.time,
    title: writeReminderTitle(planned.target, settings.wording),
    body: '',
    target: planned.target,
  }));
}
