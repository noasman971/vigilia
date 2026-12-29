// Rappels confiés au téléphone : n'ôter que les nôtres, ne reposer que ce qui a changé, tenir dans la place, un travail
// à la fois.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays } from '../../src/liturgy/day-view.ts';
import {
  CONFESSION_FAMILY,
  createPostOffice,
  createQueue,
  PRAYER_FAMILY,
  postReminders,
  type PostedReminder,
  type ReminderFamily,
} from '../../src/reminders/reminder-post.ts';
import { MAX_POSTED_REMINDERS, type ReminderTarget } from '../../src/reminders/reminders.ts';
import { FakeNotificationPort } from './fake-notification-port.ts';
import { inTimeZone } from './time-zone.ts';

const ZONE = 'America/Toronto';
const NOW = new Date(2026, 11, 29, 9);
const WORDS = { title: 'Titre', body: '' };

const remind = (date: string, body = 'Une église, à 1 km.'): PostedReminder => ({
  id: `confession:${date}`,
  date,
  ...{ time: { hour: 10, minute: 0 }, title: 'Titre', body, target: null },
});
const remindDaily = (
  id: string,
  hour = 12,
  target: ReminderTarget = { kind: 'angelus' },
): PostedReminder => ({
  ...{ id: `daily:${id}`, date: null, time: { hour, minute: 0 }, ...WORDS, target },
});
const remindNovena = (id: string, date: string): PostedReminder => ({
  ...{ id: `novena:${id}:${date}`, date, time: { hour: 19, minute: 0 }, ...WORDS },
  target: { kind: 'novena', novena: id },
});
const listDays = (count: number) => Array.from({ length: count }, (_, index) => addDays('2027-01-02', index));

let phone: FakeNotificationPort;
const post = (
  wanted: readonly PostedReminder[],
  timeZone = ZONE,
  family: ReminderFamily = CONFESSION_FAMILY,
  now = NOW,
) => postReminders(phone, { family, wanted, timeZone, now });
const postPrayers = (wanted: readonly PostedReminder[], timeZone = ZONE) =>
  post(wanted, timeZone, PRAYER_FAMILY);

beforeEach(() => {
  phone = new FakeNotificationPort();
  phone.system.set('novena:noel:2026-12-30', '');
});
afterEach(() => vi.restoreAllMocks());

describe('postReminders', () => {
  it('pose les rappels voulus, puis ne refait rien', async () => {
    const wanted = [remind('2027-01-02'), remind('2027-01-30')];
    await post(wanted);
    expect(phone.takeCalls()).toEqual(['+confession:2027-01-02', '+confession:2027-01-30']);
    await post(wanted);
    expect(phone.takeCalls()).toEqual([]);
  });

  it('refait celui dont l’église a changé, et tous après un voyage', async () => {
    await post([remind('2027-01-02'), remind('2027-01-30')]);
    phone.takeCalls();
    await post([remind('2027-01-02', 'Une autre église, à 2 km.'), remind('2027-01-30')]);
    expect(phone.takeCalls()).toEqual(['-confession:2027-01-02', '+confession:2027-01-02']);
    await post([remind('2027-01-02')], 'Europe/Paris');
    expect(phone.takeCalls()).toHaveLength(3);
  });

  it('éteint, ôte les siens et laisse les autres', async () => {
    await post([remind('2027-01-02')]);
    await post([]);
    expect(phone.listIds()).toEqual(['novena:noel:2026-12-30']);
  });

  it('sans autorisation, ne pose rien, mais ôte', async () => {
    await post([remind('2027-01-02')]);
    phone.isGranted = false;
    await post([remind('2027-01-30')]);
    expect(phone.listIds()).toEqual(['novena:noel:2026-12-30']);
  });

  it('un rappel de chaque jour ne se pose qu’une fois, et se refait si l’heure, la prière ou le fuseau change', async () => {
    phone.system.clear();
    await postPrayers([remindDaily('reminder-1')]);
    await postPrayers([remindDaily('reminder-1')]);
    expect(phone.takeCalls()).toEqual(['+daily:reminder-1']);
    const again = ['-daily:reminder-1', '+daily:reminder-1'];
    await postPrayers([remindDaily('reminder-1', 19)]);
    expect(phone.takeCalls()).toEqual(again);
    // Discret, il dit les mêmes mots : seule sa destination change.
    await postPrayers([remindDaily('reminder-1', 19, { kind: 'rosary' })]);
    expect(phone.takeCalls()).toEqual(again);
    // Android a déjà posé son alarme à l'instant de l'ancien fuseau.
    await postPrayers([remindDaily('reminder-1', 19, { kind: 'rosary' })], 'Asia/Tokyo');
    expect(phone.takeCalls()).toEqual(again);
  });

  it('la liste du téléphone fait foi : un rappel qu’il a perdu se repose, un inconnu de l’app s’ôte', async () => {
    phone.system.clear();
    const wanted = [remindDaily('reminder-1'), remindDaily('reminder-2')];
    await postPrayers(wanted);
    phone.takeCalls();
    phone.system.delete('daily:reminder-1');
    phone.system.set('daily:reminder-9', '');
    phone.system.set('novena:n1:2027-01-01', '');
    await postPrayers(wanted);
    expect(phone.takeCalls()).toEqual([
      ...['-daily:reminder-9', '-novena:n1:2027-01-01', '+daily:reminder-1'],
    ]);
  });

  it('un rappel daté dont l’instant est passé n’est pas confié, à la seconde près', async () => {
    const at = (time: number) => post([remind('2027-01-02')], ZONE, CONFESSION_FAMILY, new Date(time));
    const instant = new Date(2027, 0, 2, 10).getTime();
    await at(instant);
    expect(phone.takeCalls()).toEqual([]);
    await at(instant - 1000);
    expect(phone.takeCalls()).toEqual(['+confession:2027-01-02']);
  });

  it('le décalage lu était périmé : au lancement suivant, le même jour, à la même heure, se refait', async () => {
    // Après un voyage, app ouverte, `Intl` peut dire Tokyo quand `Date` compte encore à l'heure de Paris.
    process.env.TZ = 'Europe/Paris';
    try {
      await post([remind('2027-01-02')], 'Asia/Tokyo');
      phone.takeCalls();
      process.env.TZ = 'Asia/Tokyo';
      await post([remind('2027-01-02')], 'Asia/Tokyo');
      expect(phone.takeCalls()).toEqual(['-confession:2027-01-02', '+confession:2027-01-02']);
    } finally {
      delete process.env.TZ;
    }
  });
});

describe('la nuit où l’on recule', () => {
  /** Rappel à cette heure, ce jour-là, vu à cet instant : est-il encore confié ? */
  async function isPosted(zone: string, date: string, time: PostedReminder['time'], now: string) {
    // `postReminders` ne lit l'heure qu'avant sa première attente et juste après : le fuseau est posé pour tout l'essai.
    process.env.TZ = zone;
    try {
      const reminder = { ...remindNovena('n1', date), time };
      await post([reminder], zone, PRAYER_FAMILY, new Date(now));
      return phone.listIds().includes(reminder.id);
    } finally {
      delete process.env.TZ;
    }
  }

  it.each([
    // À Paris, 2 h 30 vient deux fois le 31 octobre 2027 : à 0 h 30, puis à 1 h 30 en temps universel.
    ['Europe/Paris', '2027-10-31', { hour: 2, minute: 30 }, '2027-10-31T00:29:00Z', '2027-10-31T01:10:00Z'],
    [
      ...(['America/New_York', '2027-11-07', { hour: 1, minute: 30 }] as const),
      ...(['2027-11-07T05:29:00Z', '2027-11-07T06:10:00Z'] as const),
    ],
    // Lord Howe ne recule que d'une demi-heure.
    [
      ...(['Australia/Lord_Howe', '2027-04-04', { hour: 1, minute: 45 }] as const),
      ...(['2027-04-03T14:44:00Z', '2027-04-03T15:05:00Z'] as const),
    ],
  ] as const)(
    '%s : passé une première fois, il ne se confie plus',
    async (zone, date, time, before, between) => {
      expect(await isPosted(zone, date, time, before)).toBe(true);
      phone.system.clear();
      // À la montre, revenue en arrière, l'heure est encore à venir.
      const wall = inTimeZone(zone, () => new Date(between).getHours() * 60 + new Date(between).getMinutes());
      expect(wall).toBeLessThan(time.hour * 60 + time.minute);
      expect(await isPosted(zone, date, time, between)).toBe(false);
    },
  );

  it('dans un fuseau fixe, rien de tel', async () => {
    const time = { hour: 2, minute: 30 };
    expect(await isPosted('Asia/Tokyo', '2027-10-31', time, '2027-10-30T17:29:00Z')).toBe(true);
    phone.system.clear();
    expect(await isPosted('Asia/Tokyo', '2027-10-31', time, '2027-10-30T17:30:00Z')).toBe(false);
  });
});

describe('la place, que toute l’app se partage', () => {
  const DAILY = Array.from({ length: 24 }, (_, index) => remindDaily(`reminder-${index + 1}`));
  const NOVENAS = ['n1', 'n2', 'n3'].flatMap((id) => listDays(9).map((date) => remindNovena(id, date)));
  const CONFESSION = listDays(26).map((date) => remind(date));

  beforeEach(() => phone.system.clear());

  it('les prières prennent la leur aux rappels de confession les plus lointains, jamais plus de 60 à la fois', async () => {
    await post(CONFESSION);
    await postPrayers([...DAILY, ...NOVENAS]);
    expect(phone.listIds('daily:')).toHaveLength(24);
    expect(phone.listIds('novena:')).toHaveLength(27);
    expect(phone.listIds('confession:')).toEqual(CONFESSION.slice(0, 9).map(({ id }) => id));
    expect(phone.mostHeld).toBe(MAX_POSTED_REMINDERS);
  });

  it('la confession se contente de la place qui reste, ses plus proches d’abord ; elle la reprend ensuite', async () => {
    await postPrayers([...DAILY, ...NOVENAS]);
    phone.takeCalls();
    await post(CONFESSION);
    expect(phone.takeCalls()).toEqual(CONFESSION.slice(0, 9).map(({ id }) => `+${id}`));
    await postPrayers(DAILY);
    await post(CONFESSION);
    expect(phone.listIds('confession:')).toHaveLength(26);
    expect(phone.mostHeld).toBe(MAX_POSTED_REMINDERS);
  });

  it('avec assez de place, aucune prière n’ôte un rappel de confession', async () => {
    await post(CONFESSION);
    phone.takeCalls();
    await postPrayers(DAILY);
    expect(phone.takeCalls().filter((call) => call.startsWith('-'))).toEqual([]);
  });

  it('sans autorisation, une prière ne prend la place de personne', async () => {
    await post(CONFESSION);
    phone.isGranted = false;
    await postPrayers([...DAILY, ...NOVENAS]);
    expect(phone.listIds()).toEqual(CONFESSION.map(({ id }) => id));
  });
});

describe('createPostOffice', () => {
  const open = () => {
    const counter = createPostOffice(phone, () => ZONE);
    return { confess: counter(CONFESSION_FAMILY), pray: counter(PRAYER_FAMILY) };
  };
  const FAR = '2999-01-01';
  const plan =
    (...wanted: readonly PostedReminder[]) =>
    () =>
      Promise.resolve(wanted);

  beforeEach(() => phone.system.clear());

  it('une prière demandée pendant un travail n’efface pas le rappel de confession qui attend', async () => {
    const { confess, pray } = open();
    const answers = await Promise.all([
      pray(plan(remindDaily('reminder-1'))),
      confess(plan(remind(FAR))),
      pray(plan(remindDaily('reminder-1'), remindDaily('reminder-2'))),
      pray(plan(remindDaily('reminder-2'))),
    ]);
    expect(answers).toEqual([true, true, true, true]);
    expect(phone.listIds().toSorted()).toEqual([`confession:${FAR}`, 'daily:reminder-2']);
  });

  it('deux demandes à la fois tiennent encore dans la place', async () => {
    const { confess, pray } = open();
    const many = Array.from({ length: 26 }, (_, index) => remind(addDays('2990-01-01', index)));
    const daily = Array.from({ length: 40 }, (_, index) => remindDaily(`r${index}`));
    await Promise.all([confess(plan(...many)), pray(plan(...daily))]);
    expect(phone.listIds('daily:')).toHaveLength(40);
    expect(phone.listIds('confession:')).toHaveLength(20);
    expect(phone.mostHeld).toBeLessThanOrEqual(MAX_POSTED_REMINDERS);
  });

  it('un refus du téléphone rend faux, et n’arrête ni l’autre famille ni la demande suivante', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { confess, pray } = open();
    const refuse = vi.spyOn(phone, 'post').mockRejectedValueOnce(new Error('panne'));
    const answers = await Promise.all([pray(plan(remindDaily('reminder-1'))), confess(plan(remind(FAR)))]);
    expect(answers).toEqual([false, true]);
    expect(warn).toHaveBeenCalledTimes(1);
    refuse.mockRestore();
    expect(await pray(plan(remindDaily('reminder-1')))).toBe(true);
    expect(phone.listIds('daily:')).toEqual(['daily:reminder-1']);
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
