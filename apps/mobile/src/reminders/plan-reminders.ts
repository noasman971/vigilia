/**
 * Plan des rappels : lesquels confier au téléphone, lesquels non, et pourquoi (ADR 0012, section 6.1). Module pur.
 *
 * Le plan ne connaît ni fuseau, ni instant, ni neuvaine : des heures de la montre, et des rappels datés. Refait à
 * chaque ouverture, il donne le même résultat tant que rien n'a changé.
 */
import { addDays } from '../liturgy/day-view.ts';
import {
  DAILY_PREFIX,
  type DailyTarget,
  type DatedReminder,
  type Reminder,
  type ReminderSettings,
  type ReminderTarget,
  type WallTime,
} from './reminders.ts';
import { compareWallMoments, isInQuietHours, type WallMoment } from './wall-time.ts';

/** Rappel à confier au téléphone. `systemId` : identifiant stable, le même d'un plan à l'autre. */
export type PlannedReminder =
  | {
      readonly kind: 'daily';
      readonly systemId: string;
      readonly target: DailyTarget;
      readonly time: WallTime;
    }
  | {
      readonly kind: 'dated';
      readonly systemId: string;
      readonly target: ReminderTarget;
      readonly date: string;
      readonly time: WallTime;
    };

/** Pourquoi un rappel n'est pas confié : éteint, heures silencieuses, heure passée, file pleine. */
export type LeftOutReason = 'off' | 'quiet-hours' | 'past' | 'no-room';

export type LeftOutReminder = {
  readonly reminder: Reminder | DatedReminder;
  readonly reason: LeftOutReason;
};

export type ReminderPlan = {
  /** Ceux de chaque jour, dans l'ordre de la personne ; puis les datés, du plus proche au plus lointain. */
  readonly toPost: readonly PlannedReminder[];
  readonly leftOut: readonly LeftOutReminder[];
  /**
   * Dernier jour où aucun rappel daté ne manque, si la file est pleine ; sinon `null`. C'est la veille du premier
   * rappel laissé : la veille d'aujourd'hui si la file est pleine dès ce jour.
   */
  readonly coveredUntil: string | null;
};

export type PlanInput = {
  /** Moment présent, à la montre. */
  readonly now: WallMoment;
  readonly settings: ReminderSettings;
  /** Rappels d'un seul jour, dans n'importe quel ordre. */
  readonly dated: readonly DatedReminder[];
  /** Places en tout : `MAX_POSTED_REMINDERS`. */
  readonly limit: number;
};

/** Du plus proche au plus lointain ; à la même minute, par identifiant, pour un ordre toujours pareil. */
function compareDated(first: DatedReminder, second: DatedReminder): number {
  return compareWallMoments(first, second) || (first.id < second.id ? -1 : 1);
}

/**
 * Range chaque rappel d'un côté ou de l'autre. `findReason` reçoit le nombre de rappels déjà gardés, et dit pourquoi
 * ôter celui-ci, ou `null`.
 */
function separate<Item extends Reminder | DatedReminder>(
  reminders: readonly Item[],
  findReason: (reminder: Item, keptCount: number) => LeftOutReason | null,
) {
  const kept: Item[] = [];
  const leftOut: { readonly reminder: Item; readonly reason: LeftOutReason }[] = [];
  for (const reminder of reminders) {
    const reason = findReason(reminder, kept.length);
    if (reason === null) kept.push(reminder);
    else leftOut.push({ reminder, reason });
  }
  return { kept, leftOut };
}

/**
 * Choisit les rappels à confier au téléphone. Un rappel de chaque jour prend une place pour toujours ; les datés se
 * partagent le reste, les plus proches d'abord. Un rappel dans les heures silencieuses est ôté, jamais déplacé.
 */
export function planReminders({ now, settings, dated, limit }: PlanInput): ReminderPlan {
  const { reminders, quietHours } = settings;
  const daily = separate(reminders, ({ isOn, time }, keptCount) => {
    if (!isOn) return 'off';
    if (isInQuietHours(time, quietHours)) return 'quiet-hours';
    return keptCount < limit ? null : 'no-room';
  });
  const room = limit - daily.kept.length;
  const single = separate([...dated].sort(compareDated), (reminder, keptCount) => {
    if (compareWallMoments(reminder, now) <= 0) return 'past';
    if (isInQuietHours(reminder.time, quietHours)) return 'quiet-hours';
    return keptCount < room ? null : 'no-room';
  });
  const firstWithoutRoom = single.leftOut.find(({ reason }) => reason === 'no-room');
  return {
    toPost: [
      ...daily.kept.map(({ id, target, time }) => ({
        kind: 'daily' as const,
        systemId: `${DAILY_PREFIX}${id}`,
        target,
        time,
      })),
      ...single.kept.map(({ id, target, date, time }) => ({
        kind: 'dated' as const,
        systemId: id,
        target,
        date,
        time,
      })),
    ],
    leftOut: [...daily.leftOut, ...single.leftOut],
    coveredUntil: firstWithoutRoom === undefined ? null : addDays(firstWithoutRoom.reminder.date, -1),
  };
}
