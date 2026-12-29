/** Ce que le téléphone garde de nos rappels, remis d'accord avec ce qui est voulu (ADR 0012, section 6.5). Pur. */
import type { TouchedReminder } from './reminder-target.ts';
import {
  CONFESSION_PREFIX,
  DAILY_PREFIX,
  MAX_POSTED_REMINDERS,
  NOVENA_PREFIX,
  type ReminderTarget,
  type WallTime,
} from './reminders.ts';
import { toInstant } from './wall-time.ts';

/** Rappel prêt à confier au téléphone. */
export type PostedReminder = {
  /** Identifiant stable : « daily:reminder-1 », « confession:2027-01-02 ». */
  readonly id: string;
  /** Son seul jour ; `null` : chaque jour, répété par le téléphone lui-même. */
  readonly date: string | null;
  readonly time: WallTime;
  readonly title: string;
  readonly body: string;
  /** Ce qu'il ouvre, gardé avec lui ; `null` : son identifiant le dit (confession). */
  readonly target: ReminderTarget | null;
};

/** Le téléphone, vu d'ici. */
export type NotificationPort = {
  isAllowed(): Promise<boolean>;
  /** Demande l'autorisation si elle peut encore se demander. */
  askPermission(): Promise<boolean>;
  /** Rappels en attente, de toute l'app. */
  list(): Promise<readonly { readonly id: string; readonly signature: string }[]>;
  /** @param signature Tout ce qui fait ce rappel, pour savoir plus tard s'il a changé. */
  post(reminder: PostedReminder, signature: string): Promise<void>;
  cancel(id: string): Promise<void>;
  /** Rappel qui vient d'ouvrir l'app, oublié aussitôt lu ; `null` si elle s'est ouverte autrement. */
  takeOpening(): TouchedReminder | null;
  /** Appelle `onOpen` à chaque rappel touché, app ouverte ou en veille. Rend de quoi arrêter. */
  listenToOpening(onOpen: (touched: TouchedReminder) => void): () => void;
};

/** Rappels d'un même travail. Il ne touche pas aux identifiants des autres, sauf pour prendre une place qui manque. */
export type ReminderFamily = {
  readonly prefixes: readonly string[];
  /** Début des rappels datés qui lui cèdent leur place, du plus lointain au plus proche ; `null` : aucun. */
  readonly yielding: string | null;
};

/** Prières de chaque jour et neuvaines : 51 au plus. La personne en a choisi chaque heure, ou chaque jour. */
export const PRAYER_FAMILY: ReminderFamily = {
  prefixes: [DAILY_PREFIX, NOVENA_PREFIX],
  yielding: CONFESSION_PREFIX,
};
/** Confession : six mois d'avance, qui prennent la place restante, jamais moins de neuf rappels. */
export const CONFESSION_FAMILY: ReminderFamily = { prefixes: [CONFESSION_PREFIX], yielding: null };

export type Posting = {
  readonly family: ReminderFamily;
  /** Rappels voulus, les plus proches d'abord : faute de place, les derniers attendent l'ouverture suivante. */
  readonly wanted: readonly PostedReminder[];
  readonly timeZone: string;
  readonly now: Date;
};

const findInstant = ({ date, time }: PostedReminder): Date | null =>
  date === null ? null : toInstant(date, time);

/**
 * Un rappel est à refaire si l'un de ces mots change. Le fuseau : Android a déjà posé l'alarme d'un rappel de chaque jour
 * à l'instant de l'ancien. L'instant : calculé avec un décalage périmé, il est corrigé au lancement suivant.
 */
function sign(reminder: PostedReminder, timeZone: string): string {
  const { date, time, title, body, target } = reminder;
  const instant = findInstant(reminder)?.getTime() ?? '';
  return JSON.stringify([date, time.hour, time.minute, timeZone, instant, title, body, target]);
}

/**
 * Met le téléphone d'accord avec les rappels voulus : ôte ceux qui ne le sont plus, puis pose le reste. Toute l'app n'en
 * confie jamais plus de `MAX_POSTED_REMINDERS`, même un instant.
 */
export async function postReminders(port: NotificationPort, posting: Posting): Promise<void> {
  const { family, wanted, timeZone, now } = posting;
  const all = await port.list();
  const isOurs = (id: string) => family.prefixes.some((prefix) => id.startsWith(prefix));
  const posted = all.filter(({ id }) => isOurs(id));
  const others = all.filter(({ id }) => !isOurs(id)).map(({ id }) => id);
  const { yielding } = family;
  // « confession:2027-01-02 » : l'ordre des lettres est celui des jours.
  const yieldable = yielding === null ? [] : others.filter((id) => id.startsWith(yielding)).sort();
  const room = Math.max(0, MAX_POSTED_REMINDERS - others.length + yieldable.length);
  // La nuit où l'on recule, l'heure est encore à venir à la montre, mais son instant est passé.
  const chosen = wanted
    .filter((reminder) => (findInstant(reminder)?.getTime() ?? Infinity) > now.getTime())
    .slice(0, room);
  const signatures = new Map(chosen.map((reminder) => [reminder.id, sign(reminder, timeZone)]));
  const kept = new Set(
    posted.filter(({ id, signature }) => signatures.get(id) === signature).map(({ id }) => id),
  );
  for (const { id } of posted) if (!kept.has(id)) await port.cancel(id);
  if (chosen.length === kept.size || !(await port.isAllowed())) return;
  const excess = Math.max(0, others.length + chosen.length - MAX_POSTED_REMINDERS);
  for (const id of yieldable.slice(yieldable.length - excess)) await port.cancel(id);
  for (const reminder of chosen) {
    if (!kept.has(reminder.id)) await port.post(reminder, signatures.get(reminder.id) ?? '');
  }
}

/**
 * Un travail à la fois ; de plusieurs demandes en attente, seule la dernière compte. Chacune finit avec la file : elle
 * échoue si le dernier travail échoue. L'échec d'un travail plus ancien est oublié, le suivant refait tout.
 */
export function createQueue(): (job: () => Promise<void>) => Promise<void> {
  let running: Promise<void> | null = null;
  let waiting: (() => Promise<void>) | null = null;
  const drain = async () => {
    while (waiting !== null) {
      const job = waiting;
      waiting = null;
      try {
        await job();
      } catch (error) {
        if (waiting === null) throw error;
      }
    }
  };
  return (job) => {
    waiting = job;
    running ??= drain().finally(() => {
      running = null;
    });
    return running;
  };
}

/** Un travail après l'autre, et tous sont menés : contrairement à `createQueue`, aucun n'en remplace un autre. */
export function createLine(): (job: () => Promise<void>) => Promise<void> {
  let last = Promise.resolve();
  return (job) => {
    const done = last.then(job);
    last = done.catch(() => undefined);
    return done;
  };
}

/** Rappels voulus, calculés au dernier moment : ils peuvent avoir changé pendant l'attente. */
export type ReminderPlanner = () => Promise<readonly PostedReminder[]>;

/**
 * De quoi confier chaque famille de rappels au téléphone. Chacune a sa file : le dernier choix d'une prière ne fait pas
 * oublier un rappel de confession en attente. Toutes passent l'une après l'autre devant le téléphone, dont elles se
 * partagent les places.
 */
export function createPostOffice(port: NotificationPort, readTimeZone: () => string) {
  const inOrder = createLine();
  return (family: ReminderFamily) => {
    const inTurn = createQueue();
    /** @returns Faux si le téléphone n'a pas suivi : à refaire. */
    return (plan: ReminderPlanner): Promise<boolean> =>
      inTurn(async () => {
        const wanted = await plan();
        await inOrder(() =>
          postReminders(port, { family, wanted, timeZone: readTimeZone(), now: new Date() }),
        );
      }).then(
        () => true,
        (error: unknown) => {
          console.warn('Rappels non mis à jour.', error);
          return false;
        },
      );
  };
}
