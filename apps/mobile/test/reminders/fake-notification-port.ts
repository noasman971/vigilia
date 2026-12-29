// Téléphone simulé, vu par les rappels : ce qu'il garde, ce qu'on lui demande, et s'il l'autorise.
import type { NotificationPort, PostedReminder } from '../../src/reminders/reminder-post.ts';

export class FakeNotificationPort implements NotificationPort {
  /** Rappels en attente : identifiant, signature. */
  readonly system = new Map<string, string>();
  readonly posted = new Map<string, PostedReminder>();
  /** « +id » : posé ; « -id » : ôté. */
  calls: string[] = [];
  isGranted = true;
  /** Le plus grand nombre de rappels gardés à la fois. */
  mostHeld = 0;

  isAllowed = () => Promise.resolve(this.isGranted);
  askPermission = () => Promise.resolve(this.isGranted);
  list = () => Promise.resolve([...this.system].map(([id, signature]) => ({ id, signature })));
  async post(reminder: PostedReminder, signature: string) {
    await Promise.resolve();
    this.calls.push(`+${reminder.id}`);
    this.system.set(reminder.id, signature);
    this.posted.set(reminder.id, reminder);
    this.mostHeld = Math.max(this.mostHeld, this.system.size);
  }
  async cancel(id: string) {
    await Promise.resolve();
    this.calls.push(`-${id}`);
    this.system.delete(id);
    this.posted.delete(id);
  }
  takeOpening = () => null;
  listenToOpening = () => () => undefined;

  /** Ce qui a été demandé depuis la dernière lecture. */
  takeCalls(): readonly string[] {
    const { calls } = this;
    this.calls = [];
    return calls;
  }
  listIds = (prefix = ''): readonly string[] => [...this.system.keys()].filter((id) => id.startsWith(prefix));
}
