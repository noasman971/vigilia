/** Ce que dit un rappel de confession, et les jours où il sonne. Pur. */
import type { ChurchDirectory } from '../../churches/church-directory.ts';
import { writeDistance } from '../../churches/church-geometry.ts';
import type { Place } from '../../churches/church-types.ts';
import { findNextConfession } from '../../churches/next-confession.ts';
import { listReminderDays, type ConfessionReminder } from '../../companion/confession-reminder.ts';
import type { PostedReminder } from '../../reminders/reminder-post.ts';
import { readWallMoment, toInstant } from '../../reminders/wall-time.ts';

export const REMINDER_PREFIX = 'confession:';
export const REMINDER_TITLE = 'Le moment de se confesser';

/**
 * Rappels confiés d'avance : six mois à un par semaine. iOS n'en garde que 64 pour toute l'app, et les neuvaines ont
 * besoin des leurs.
 */
const POSTED_COUNT = 26;

/** Où chercher une église. */
export type ChurchChoice = {
  /** `null` : la bibliothèque n'a pas les églises, le rappel n'en nomme pas. */
  readonly directory: ChurchDirectory | null;
  readonly place: Place;
  readonly onlyTraditional: boolean;
};

/** « Saint-Joseph, à 1,2 km. » : l'église qui confesse le plus près à ce moment-là ; vide s'il n'y en a pas. */
export function nameNearestChurch({ directory, place, onlyTraditional }: ChurchChoice, moment: Date): string {
  const next = directory === null ? null : findNextConfession(directory, place, onlyTraditional, moment);
  return next === null ? '' : `${next.church.name}, à ${writeDistance(next.distance)}.`;
}

/** @param pause Attendue avant chaque église : la chercher prend du temps, et l'écran ne doit pas se figer. */
export async function planConfessionReminders(
  reminder: ConfessionReminder,
  choice: ChurchChoice,
  now: Date,
  pause: () => Promise<void>,
): Promise<readonly PostedReminder[]> {
  const { time } = reminder;
  const planned: PostedReminder[] = [];
  for (const date of listReminderDays(reminder, readWallMoment(now), POSTED_COUNT)) {
    await pause();
    const body = nameNearestChurch(choice, toInstant(date, time));
    planned.push({ id: `${REMINDER_PREFIX}${date}`, date, time, title: REMINDER_TITLE, body });
  }
  return planned;
}
