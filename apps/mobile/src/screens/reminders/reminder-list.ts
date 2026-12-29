/** Écran « Rappels de prière » : ordre des lignes, heure proposée, et phrases. Pur. À valider par le propriétaire. */
import { writeReminderDay } from '../../companion/confession-reminder.ts';
import { addDays } from '../../liturgy/day-view.ts';
import type { NextReminder } from '../../reminders/next-reminder.ts';
import { DISCREET_TITLE, nameTarget, writeWallTime } from '../../reminders/reminder-words.ts';
import type { Reminder, ReminderTarget, WallTime } from '../../reminders/reminders.ts';

export const REMINDER_TEXTS = {
  title: 'Rappels de prière',
  none: 'Aucun rappel. Ajoutez-en un, à l’heure que vous voulez.',
  /** Sans le texte de l'Angélus, seules les neuvaines ont un rappel. */
  onlyNovenas: 'Aucun rappel. L’heure d’une neuvaine se choisit sur sa page.',
  /** Il y en a, éteints ou passés. */
  noneComing: 'Aucun rappel à venir.',
  daily: 'Chaque jour',
  add: 'Ajouter un rappel de l’Angélus',
  addAnswer: 'Ajouter',
  taken: 'Un rappel sonne déjà à cette heure.',
  full: 'Vingt-quatre rappels sont gardés. Pour en ajouter un, supprimez-en un.',
  time: 'À quelle heure',
  remove: 'Supprimer ce rappel',
  novenas: 'Neuvaines',
  novenaOff: 'Sans rappel',
  late: 'Votre téléphone peut retarder un rappel, et en taire si l’app reste longtemps fermée.',
  chooseTime: 'Choisir une heure',
} as const;

const countMinutes = ({ hour, minute }: WallTime): number => hour * 60 + minute;

export const sortByTime = (reminders: readonly Reminder[]): readonly Reminder[] =>
  [...reminders].sort((first, second) => countMinutes(first.time) - countMinutes(second.time));

/** Points de départ de la feuille, que la personne change ensuite : aucune règle ne les fixe dans l'app. */
const FIRST_HOURS: readonly number[] = [12, 18, 6];
/** Ces trois-là prises, la première heure libre à partir de sept heures. */
const OTHER_HOURS = Array.from({ length: 24 }, (_, rank) => (rank + 7) % 24);

/** Heure proposée pour un rappel de l'Angélus de plus : libre, sinon « Ajouter » ne ferait rien. */
export function suggestAngelusTime(reminders: readonly Reminder[]): WallTime {
  const taken = new Set(
    reminders.filter(({ target }) => target.kind === 'angelus').map(({ time }) => countMinutes(time)),
  );
  const hour = [...FIRST_HOURS, ...OTHER_HOURS].find((first) => !taken.has(first * 60));
  return { hour: hour ?? 12, minute: 0 };
}

/** Une prière que cette version n'a pas garde sa ligne : son rappel sonne, et doit pouvoir se supprimer. */
export const nameReminder = (target: ReminderTarget): string => nameTarget(target) ?? 'Prière';

/** « aujourd'hui, 18 h » ; « demain, 6 h 30 » ; « samedi 2 janvier, 20 h ». */
export function writeMoment(date: string, time: WallTime, today: string): string {
  const day = date === today ? 'aujourd’hui' : date === addDays(today, 1) ? 'demain' : writeReminderDay(date);
  return `${day}, ${writeWallTime(time)}`;
}

/** « Prochain : Neuvaine, demain, 20 h. » */
export const describeNext = ({ reminder, date }: NextReminder, today: string): string =>
  `Prochain : ${reminder.target === null ? DISCREET_TITLE : nameReminder(reminder.target)}, ` +
  `${writeMoment(date, reminder.time, today)}.`;

/** Sous « Rappels de prière », dans une ligne qui y mène. */
export const describeLink = (next: NextReminder | null, today: string): string =>
  next === null
    ? REMINDER_TEXTS.chooseTime
    : `Prochain : ${writeMoment(next.date, next.reminder.time, today)}`;
