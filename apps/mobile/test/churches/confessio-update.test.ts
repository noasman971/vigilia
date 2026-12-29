// La mise à jour de Confessio : contrôlée ligne par ligne, bornée, et sans rien qui dise où l'on est.
import { describe, expect, it } from 'vitest';
import type { ConfessioDocument } from '../../src/churches/church-types.ts';
import { readSitesPage } from '../../src/churches/confessio-answer.ts';
import {
  fetchUpdate,
  keepUpdate,
  readKeptUpdate,
  UPDATE_KEY,
  type ConfessioUpdate,
} from '../../src/churches/confessio-update.ts';
import type { PreferencesStore } from '../../src/preferences/store.ts';
import { confessio, openChurches, PLACE, RELEASE, uuid } from './directory-fixtures.ts';

const SINCE = '2026-12-28T10:00:00.000Z';
const [SITE, OTHER_SITE] = [uuid('a'), uuid('b')];
const [CHURCH, NEW_CHURCH] = [uuid('1'), uuid('2')];
const DOCUMENT: ConfessioDocument = {
  ...{ le: RELEASE, depuis: SINCE, x: ['Ancien horaire.'], s: [SITE, OTHER_SITE] },
  e: [
    confessio(CHURCH, { sentences: [0], dates: [1, 600, 660] }),
    confessio(uuid('3'), { name: 'Fermée depuis', dates: [1, 600, 660], lat: 48.1 }),
    confessio(uuid('4'), { name: 'Autre site', dates: [2, 600, 660], lat: 48.2, site: 1 }),
  ],
};

const event = (start: unknown, end: unknown = null) => ({ start, end });
const row = (fields: Readonly<Record<string, unknown>> = {}) => ({
  website_uuid: SITE,
  updated_at: '2026-12-29T08:00:00Z',
  schedules_by_churches: [{ church_uuid: CHURCH, schedules: [{ explanation: 'Nouvel horaire.' }] }],
  events_by_churches: [
    { church_uuid: CHURCH, events: [event('2026-12-30T17:00:00', '2026-12-30T18:00:00')] },
  ],
  ...fields,
});
const readPage = (rows: unknown) => readSitesPage(JSON.stringify(rows), RELEASE, RELEASE);

describe('une page', () => {
  it('donne les phrases et les dates, comptées depuis le relevé', () => {
    expect(readPage([row()])?.sites).toEqual([
      {
        site: SITE,
        updatedAt: '2026-12-29T08:00:00.000Z',
        churches: [[CHURCH, ['Nouvel horaire.'], [2, 1020, 1080]]],
      },
    ]);
  });

  it('une ligne fausse est laissée, pas la page', () => {
    const wrong = [
      null,
      7,
      row({ website_uuid: 'x' }),
      row({ updated_at: 'hier' }),
      row({ events_by_churches: 0 }),
    ];
    const page = readPage([...wrong, row()]);
    expect(page?.received).toBe(6);
    expect(page?.sites).toHaveLength(1);
  });

  it('une date fausse, passée ou mal finie ne devient pas un horaire', () => {
    const events = [
      event('2026-12-27T10:00:00'),
      event('2026-02-31T10:00:00'),
      event('2026-12-31T25:00:00'),
      event(12),
      event('2026-12-31T10:00:00', '2026-12-31T09:00:00'),
      event('2026-12-29T10:00:00', '2026-12-29T10:30:00'),
    ];
    const page = readPage([row({ events_by_churches: [{ church_uuid: CHURCH, events }] })]);
    // Dans l'ordre des dates ; une fin d'avant le début est inconnue.
    expect(page?.sites[0]?.churches[0]?.[2]).toEqual([1, 600, 630, 3, 600, 0]);
  });

  it('une adresse électronique ne va ni à l’écran, ni dans le téléphone', () => {
    const explain = (...sentences: readonly string[]) => {
      const schedules = sentences.map((explanation) => ({ explanation }));
      const page = readPage([row({ schedules_by_churches: [{ church_uuid: CHURCH, schedules }] })]);
      return page?.sites[0]?.churches[0]?.[1];
    };
    expect(
      explain('Sur rendez-vous : prenom.nom@paroisse.example', 'Le samedi (mailto:a@b.example) à 17 h.'),
    ).toEqual(['Sur rendez-vous', 'Le samedi à 17 h.']);
    expect(explain('curé@ paroisse.example', 'Messe @ St. Jean')).toEqual(['Messe @ St. Jean']);
  });

  it.each(['', '<html>', '{"detail":"erreur"}'])('« %s » n’est pas une page', (text) => {
    expect(readSitesPage(text, RELEASE, RELEASE)).toBeNull();
  });
});

const makeAsk = (pages: readonly (string | null)[]) => {
  const asked: string[] = [];
  const ask = (address: string) => {
    asked.push(address);
    return Promise.resolve(pages[asked.length - 1] ?? null);
  };
  return { asked, ask };
};
const TODAY = '2026-12-29';
const fetchWith = (pages: readonly (string | null)[], kept: ConfessioUpdate | null = null) => {
  const { asked, ask } = makeAsk(pages);
  return fetchUpdate({ document: DOCUMENT, kept, today: TODAY, ask }).then((update) => ({ asked, update }));
};
const fullPage = (updatedAt: string) => JSON.stringify(Array(100).fill(row({ updated_at: updatedAt })));

describe('la demande', () => {
  it('ne dit que la date du relevé : ni lieu, ni position', async () => {
    const { asked, update } = await fetchWith([JSON.stringify([row()])]);
    expect(asked).toEqual([
      `https://confessio.fr/api/schedulings?limit=100&offset=0&updated_from=${encodeURIComponent(SINCE)}`,
    ]);
    expect(update).toMatchObject({ since: '2026-12-29T08:00:00.000Z', day: TODAY, asked: TODAY });
  });

  it('au plus une fois par jour', async () => {
    const { update } = await fetchWith(['[]']);
    const again = await fetchWith(['[]'], update);
    expect(again).toEqual({ asked: [], update: null });
  });

  it('hors ligne, rien ne change, et l’app redemandera', async () => {
    expect((await fetchWith([null])).update).toBeNull();
  });

  it('s’arrête à dix pages ; le lendemain reprend où elle en était', async () => {
    const pages = Array.from({ length: 30 }, (_, page) =>
      fullPage(`2026-12-29T08:${String(page).padStart(2, '0')}:00Z`),
    );
    const { asked, update } = await fetchWith(pages);
    expect(asked).toHaveLength(10);
    // Pas tout reçu : l'écran ne dit pas que les horaires sont d'aujourd'hui.
    expect(update).toMatchObject({ since: '2026-12-29T08:09:00.000Z', day: '', asked: TODAY });
  });

  it('une réponse coupée garde ce qui est venu, et reprend le jour même', async () => {
    const { update } = await fetchWith([fullPage('2026-12-29T08:00:00Z'), null]);
    expect(Object.keys(update?.sites ?? {})).toEqual([SITE]);
    // Ni entière, ni demandée : la prochaine ouverture de l'écran redemande, depuis la dernière page venue.
    expect(update).toMatchObject({ day: '', asked: '', since: '2026-12-29T08:00:00.000Z' });
    const { asked, update: next } = await fetchWith([JSON.stringify([row()])], update);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain(encodeURIComponent('2026-12-29T08:00:00.000Z'));
    expect(next).toMatchObject({ day: TODAY, asked: TODAY });
  });

  it('coupée le lendemain d’une mise à jour entière, elle dit encore la date de celle-là', async () => {
    const kept = { base: SINCE, since: SINCE, day: '2026-12-28', asked: '2026-12-28', sites: {} };
    const { update } = await fetchWith([fullPage('2026-12-29T08:00:00Z'), null], kept);
    expect(update).toMatchObject({ day: '2026-12-28', asked: '2026-12-28' });
  });
});

describe('l’annuaire mis à jour', () => {
  const quiet = [{ id: NEW_CHURCH, lat: 48.3 }];
  const open = async (rows: readonly unknown[]) => {
    const { update } = await fetchWith([JSON.stringify(rows)]);
    return openChurches({ confessio: DOCUMENT, quiet }, update);
  };

  it('remplace les horaires de tout le site, et d’eux seuls ; une église qui n’en a plus reste', async () => {
    const directory = await open([row()]);
    const dates = directory.loadAround(PLACE, 100).map(({ name, dates }) => [name, dates]);
    expect(Object.fromEntries(dates)).toEqual({
      ...{ 'Église inventée': [2, 1020, 1080], 'Fermée depuis': [], 'Autre site': [2, 600, 660] },
      'Église sans horaire': [],
    });
    expect(directory.find(CHURCH)).toMatchObject({ sentences: ['Nouvel horaire.'], dates: [2, 1020, 1080] });
    expect(directory.timesDate).toBe(TODAY);
  });

  it('donne son horaire à une église qui n’en avait pas', async () => {
    const events = [{ church_uuid: NEW_CHURCH, events: [event('2026-12-30T17:00:00')] }];
    const directory = await open([row({ schedules_by_churches: [], events_by_churches: events })]);
    expect(directory.find('c0-0')).toMatchObject({ name: 'Église sans horaire', dates: [2, 1020, 0] });
  });

  it('laisse une église que personne ne sait placer', async () => {
    const events = [{ church_uuid: uuid('9'), events: [event('2026-12-30T17:00:00')] }];
    const directory = await open([row({ events_by_churches: events })]);
    expect(directory.find(uuid('9'))).toBeNull();
  });
});

describe('ce que garde le téléphone', () => {
  const makeStore = () => {
    const kept = new Map<string, string>();
    const store = {
      get: (key: string) => kept.get(key) ?? null,
      set: (key: string, value: string) => void kept.set(key, value),
      remove: (key: string) => void kept.delete(key),
    } as unknown as PreferencesStore;
    return { kept, store };
  };

  it('se relit, et ne vaut que pour son relevé', async () => {
    const { store } = makeStore();
    const { update } = await fetchWith([JSON.stringify([row()])]);
    if (update === null) throw new Error('Mise à jour absente.');
    expect(keepUpdate(store, update)).toBe(true);
    expect(readKeptUpdate(store, DOCUMENT)).toEqual(update);
    expect(readKeptUpdate(store, { ...DOCUMENT, depuis: '2027-01-15T10:00:00.000Z' })).toBeNull();
  });

  it('abîmé, il est laissé', () => {
    const { kept, store } = makeStore();
    for (const text of ['', '{', '[]', JSON.stringify({ base: SINCE, sites: 3 })]) {
      kept.set(UPDATE_KEY, text);
      expect(readKeptUpdate(store, DOCUMENT)).toBeNull();
    }
  });
});
