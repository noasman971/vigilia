/** Rappels des prières et des neuvaines, prêts à confier au téléphone : le plan, puis les mots. Pur. */
import { listNovenaReminders, type Novena } from '../devotions/novena.ts';
import { planReminders } from './plan-reminders.ts';
import { writeReminderTitle } from './reminder-words.ts';
import type { PostedReminder } from './reminder-post.ts';
import {
  DEFAULT_REMINDER_SETTINGS,
  isTwin,
  MAX_POSTED_REMINDERS,
  type Reminder,
  type ReminderSettings,
} from './reminders.ts';
import { readWallMoment } from './wall-time.ts';

/** Allumés, sans les doubles : une heure changée peut rejoindre celle d'un autre rappel de la même prière. */
const listLit = (reminders: readonly Reminder[]): readonly Reminder[] =>
  reminders
    .filter(({ isOn }) => isOn)
    .filter((reminder, rank, lit) => lit.findIndex((other) => isTwin(other, reminder)) === rank);

/** Ceux de chaque jour d'abord, puis ceux des neuvaines, du plus proche au plus lointain. */
export function listPrayerReminders(
  settings: ReminderSettings,
  novenas: readonly Novena[],
  now: Date,
): readonly PostedReminder[] {
  const { toPost } = planReminders({
    now: readWallMoment(now),
    settings: { ...settings, reminders: listLit(settings.reminders) },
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

/** Vrai si cette neuvaine sonnera encore, à son heure : le neuvième jour, celle-ci peut être passée. */
export const willRing = (novena: Novena, now: Date): boolean =>
  listPrayerReminders(DEFAULT_REMINDER_SETTINGS, [novena], now).length > 0;
