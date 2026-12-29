/**
 * Rappels : formes, bornes, valeurs de départ (ADR 0012, section 4.5). Module pur.
 *
 * Il n'importe rien des dévotions : un rappel ne connaît que sa destination et son heure. Aucun mot montré, aucun
 * texte de prière.
 */

/** Heure de la montre, sans fuseau. */
export type WallTime = { readonly hour: number; readonly minute: number };

/** Ce qu'un rappel ouvre. */
export type ReminderTarget =
  | { readonly kind: 'rosary' }
  /** Angélus ou « Regina cæli » : le rappel ne sait pas lequel est du jour, l'écran le choisit à l'ouverture. */
  | { readonly kind: 'angelus' }
  | { readonly kind: 'mass' }
  | { readonly kind: 'novena'; readonly novena: string }
  /** Clé du catalogue des prières. Une clé inconnue ouvrira la liste des prières. */
  | { readonly kind: 'prayer'; readonly prayer: string };

/** Ce qu'ouvre un rappel de chaque jour : jamais une neuvaine, il sonnerait encore après elle. */
export type DailyTarget = Exclude<ReminderTarget, { readonly kind: 'novena' }>;

/** Rappel de chaque jour, à la même heure de la montre. */
export type Reminder = {
  readonly id: string;
  readonly target: DailyTarget;
  readonly time: WallTime;
  readonly isOn: boolean;
};

/** Rappel d'un seul jour. */
export type DatedReminder = {
  /** Identifiant donné tel quel au téléphone, différent de tous les autres : « novena:<clé>:<jour> ». */
  readonly id: string;
  readonly target: ReminderTarget;
  /** Jour qui existe : « 2026-11-29 ». */
  readonly date: string;
  readonly time: WallTime;
};

/** Heures silencieuses : début compris, fin exclue. Elles peuvent passer minuit. */
export type QuietHours = { readonly from: WallTime; readonly to: WallTime };

export type ReminderSettings = {
  readonly reminders: readonly Reminder[];
  readonly quietHours: QuietHours | null;
  /** « discreet » : le rappel ne nomme pas la prière. */
  readonly wording: 'discreet' | 'named';
};

/** Débuts des identifiants donnés au téléphone : chaque sorte de rappel n'ôte que les siens. */
export const DAILY_PREFIX = 'daily:';
export const NOVENA_PREFIX = 'novena:';
export const CONFESSION_PREFIX = 'confession:';

/** Rappels de chaque jour, au plus. Ils laissent 36 places aux rappels datés. */
export const MAX_DAILY_REMINDERS = 24;

/** Rappels confiés au téléphone, au plus. iOS en garde 64, et tait les autres sans le dire. */
export const MAX_POSTED_REMINDERS = 60;

/** Au premier lancement : aucun rappel, et un libellé discret (ADR 0012, point 15). */
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  reminders: [],
  quietHours: null,
  wording: 'discreet',
};

/** Même prière, à la même heure. */
export const isTwin = (first: Reminder, second: Pick<Reminder, 'target' | 'time'>): boolean =>
  first.time.hour === second.time.hour &&
  first.time.minute === second.time.minute &&
  first.target.kind === second.target.kind &&
  (first.target.kind !== 'prayer' ||
    second.target.kind !== 'prayer' ||
    first.target.prayer === second.target.prayer);

/**
 * Ajoute un rappel de chaque jour, allumé, avec une clé libre. La même prière à la même heure se rallume, sans se doubler.
 * @returns `null` s'il y en a déjà 24.
 */
export function addReminder(
  settings: ReminderSettings,
  target: DailyTarget,
  time: WallTime,
): ReminderSettings | null {
  const { reminders } = settings;
  const twin = reminders.find((reminder) => isTwin(reminder, { target, time }));
  if (twin !== undefined) return editReminder(settings, twin.id, { isOn: true });
  if (reminders.length >= MAX_DAILY_REMINDERS) return null;
  const taken = new Set(reminders.map(({ id }) => id));
  let number = 1;
  while (taken.has(`reminder-${number}`)) number += 1;
  return { ...settings, reminders: [...reminders, { id: `reminder-${number}`, target, time, isOn: true }] };
}

/** Change un rappel de chaque jour : son heure, ou allumé ou éteint. Une clé inconnue ne change rien. */
export const editReminder = (
  settings: ReminderSettings,
  id: string,
  change: Partial<Pick<Reminder, 'time' | 'isOn'>>,
): ReminderSettings => ({
  ...settings,
  reminders: settings.reminders.map((reminder) =>
    reminder.id === id ? { ...reminder, ...change } : reminder,
  ),
});

/** Ôte un rappel de chaque jour. */
export const removeReminder = (settings: ReminderSettings, id: string): ReminderSettings => ({
  ...settings,
  reminders: settings.reminders.filter((reminder) => reminder.id !== id),
});
