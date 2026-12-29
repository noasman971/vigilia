/** Ce que dit un rappel de confession, et les jours où il sonne. Pur. */
import type { ChurchDirectory } from '../../churches/church-directory.ts';
import { writeDistance } from '../../churches/church-geometry.ts';
import { writeConfession, writeSurveyDate } from '../../churches/church-times.ts';
import type { Place } from '../../churches/church-types.ts';
import { findNextConfession } from '../../churches/next-confession.ts';
import { listReminderDays, type ConfessionReminder } from '../../companion/confession-reminder.ts';
import type { PostedReminder } from '../../reminders/reminder-post.ts';
import { readWallMoment, toInstant } from '../../reminders/wall-time.ts';

export const REMINDER_PREFIX = 'confession:';
/** Seuls mots d'un rappel discret : un écran verrouillé se lit par-dessus l'épaule. */
export const DISCREET_TITLE = 'Le moment que vous avez choisi';
export const NAMED_TITLE = 'Le moment de se confesser';

/**
 * Rappels confiés d'avance : six mois à un par semaine. iOS n'en garde que 64 pour toute l'app, et les neuvaines ont
 * besoin des leurs.
 */
const POSTED_COUNT = 26;

/** Où chercher une église. */
export type ChurchChoice = {
  /** `null` : la bibliothèque n'a pas les églises, le rappel n'en nomme pas. */
  readonly directory: ChurchDirectory | null;
  /** `null` : aucun lieu choisi. Le rappel ne nomme pas l'église d'une ville où la personne n'est pas. */
  readonly place: Place | null;
  readonly onlyTraditional: boolean;
};

/**
 * « Saint-Joseph, à 1,2 km. Confession : aujourd'hui de 17 h à 18 h. Horaire de Confessio au 28 décembre 2026. » ; vide sans
 * lieu, ou sans confession près de lui.
 */
function describeNearestChurch({ directory, place, onlyTraditional }: ChurchChoice, moment: Date): string {
  if (directory === null || place === null) return '';
  const next = findNextConfession(directory, place, onlyTraditional, moment);
  if (next === null) return '';
  const survey = writeSurveyDate(next.church, directory.timesDate);
  const words = `${next.church.name}, à ${writeDistance(next.distance)}. ${writeConfession(next.slot, next.now)}.`;
  return survey === '' ? words : `${words} ${survey}.`;
}

/** Ce que l'écran verrouillé montrera à ce moment-là. */
export const writeReminder = (
  { wording }: ConfessionReminder,
  choice: ChurchChoice,
  moment: Date,
): Pick<PostedReminder, 'title' | 'body'> =>
  wording === 'named'
    ? { title: NAMED_TITLE, body: describeNearestChurch(choice, moment) }
    : { title: DISCREET_TITLE, body: '' };

/** @param pause Attendue avant chaque église : la chercher prend du temps, et l'écran ne doit pas se figer. */
export async function planConfessionReminders(
  reminder: ConfessionReminder,
  choice: ChurchChoice,
  now: Date,
  pause: () => Promise<void>,
): Promise<readonly PostedReminder[]> {
  const { time, wording } = reminder;
  const planned: PostedReminder[] = [];
  for (const date of listReminderDays(reminder, readWallMoment(now), POSTED_COUNT)) {
    if (wording === 'named') await pause();
    const words = writeReminder(reminder, choice, toInstant(date, time));
    planned.push({ id: `${REMINDER_PREFIX}${date}`, date, time, ...words });
  }
  return planned;
}
