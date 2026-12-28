// Rappels confiés au téléphone : n'ôter que les nôtres, ne reposer que ce qui a changé, un travail à la fois.
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createQueue,
  postReminders,
  type NotificationPort,
  type PostedReminder,
} from '../../src/reminders/reminder-post.ts';

const ZONE = 'America/Toronto';
const remind = (date: string, body = 'Une église, à 1 km.'): PostedReminder => ({
  id: `confession:${date}`,
  date,
  ...{ time: { hour: 10, minute: 0 }, title: 'Titre', body },
});

let calls: string[];
let system: Map<string, string>;
let isAllowed: boolean;
const port: NotificationPort = {
  isAllowed: () => Promise.resolve(isAllowed),
  askPermission: () => Promise.resolve(isAllowed),
  list: () => Promise.resolve([...system].map(([id, signature]) => ({ id, signature }))),
  post: ({ id }, signature) => {
    calls.push(`+${id}`);
    system.set(id, signature);
    return Promise.resolve();
  },
  cancel: (id) => {
    calls.push(`-${id}`);
    system.delete(id);
    return Promise.resolve();
  },
  listenToOpening: () => () => undefined,
};
const post = (wanted: readonly PostedReminder[], zone = ZONE) =>
  postReminders(port, 'confession:', wanted, zone);

beforeEach(() => {
  calls = [];
  system = new Map([['novena:noel:2026-12-28', '']]);
  isAllowed = true;
});

describe('postReminders', () => {
  it('pose les rappels voulus, puis ne refait rien', async () => {
    const wanted = [remind('2027-01-02'), remind('2027-01-30')];
    await post(wanted);
    expect(calls).toEqual(['+confession:2027-01-02', '+confession:2027-01-30']);
    calls = [];
    await post(wanted);
    expect(calls).toEqual([]);
  });

  it('refait celui dont l’église a changé, et tous après un voyage', async () => {
    await post([remind('2027-01-02'), remind('2027-01-30')]);
    calls = [];
    await post([remind('2027-01-02', 'Une autre église, à 2 km.'), remind('2027-01-30')]);
    expect(calls).toEqual(['-confession:2027-01-02', '+confession:2027-01-02']);
    calls = [];
    await post([remind('2027-01-02')], 'Europe/Paris');
    expect(calls).toHaveLength(3);
  });

  it('éteint, ôte les siens et laisse les autres', async () => {
    await post([remind('2027-01-02')]);
    await post([]);
    expect([...system.keys()]).toEqual(['novena:noel:2026-12-28']);
  });

  it('sans autorisation, ne pose rien, mais ôte', async () => {
    await post([remind('2027-01-02')]);
    isAllowed = false;
    await post([remind('2027-01-30')]);
    expect([...system.keys()]).toEqual(['novena:noel:2026-12-28']);
  });
});

describe('createQueue', () => {
  it('ne mène qu’un travail à la fois, et saute ceux qu’un plus récent remplace', async () => {
    const inTurn = createQueue();
    const done: string[] = [];
    const work = (name: string) => async () => {
      done.push(`début ${name}`);
      await Promise.resolve();
      done.push(`fin ${name}`);
    };
    await Promise.all([inTurn(work('un')), inTurn(work('deux')), inTurn(work('trois'))]);
    expect(done).toEqual(['début un', 'fin un', 'début trois', 'fin trois']);
  });

  it('un travail échoue : celui qui attendait se mène quand même, et répond de la file', async () => {
    const inTurn = createQueue();
    const done: string[] = [];
    const failing = inTurn(async () => {
      await Promise.resolve();
      throw new Error('panne');
    });
    const last = inTurn(() => Promise.resolve(void done.push('dernier')));
    await expect(Promise.all([failing, last])).resolves.toBeDefined();
    expect(done).toEqual(['dernier']);
  });

  it('repart après un échec', async () => {
    const inTurn = createQueue();
    await expect(inTurn(() => Promise.reject(new Error('panne')))).rejects.toThrow('panne');
    const done: string[] = [];
    await inTurn(() => Promise.resolve(void done.push('suite')));
    expect(done).toEqual(['suite']);
  });
});
