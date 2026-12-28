/** Ce que le téléphone garde de nos rappels, remis d'accord avec ce qui est voulu (ADR 0012, section 6.5). Pur. */
import type { WallTime } from './reminders.ts';

/** Rappel d'un seul jour, prêt à confier au téléphone. */
export type PostedReminder = {
  /** Identifiant stable : « confession:2027-01-02 ». */
  readonly id: string;
  readonly date: string;
  readonly time: WallTime;
  readonly title: string;
  readonly body: string;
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
  /** Appelle `onOpen` avec le rappel touché, y compris celui qui vient d'ouvrir l'app. Rend de quoi arrêter. */
  listenToOpening(onOpen: (id: string) => void): () => void;
};

/** Un rappel est à refaire si l'un de ces mots change, fuseau compris : Android garde un instant. */
const sign = ({ date, time, title, body }: PostedReminder, timeZone: string): string =>
  [date, time.hour, time.minute, timeZone, title, body].join('|');

/**
 * Met le téléphone d'accord avec les rappels voulus : ôte ceux qui ne le sont plus, puis pose le reste. Ne touche que
 * les identifiants qui commencent par `prefix`.
 */
export async function postReminders(
  port: NotificationPort,
  prefix: string,
  wanted: readonly PostedReminder[],
  timeZone: string,
): Promise<void> {
  const posted = (await port.list()).filter(({ id }) => id.startsWith(prefix));
  const signatures = new Map(wanted.map((reminder) => [reminder.id, sign(reminder, timeZone)]));
  const kept = new Set(
    posted.filter(({ id, signature }) => signatures.get(id) === signature).map(({ id }) => id),
  );
  for (const { id } of posted) if (!kept.has(id)) await port.cancel(id);
  if (wanted.length === 0 || !(await port.isAllowed())) return;
  for (const reminder of wanted) {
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
