// Horaires lus sur les sites des paroisses : ce qui se montre, ce qui se met à jour, ce qui se refuse.
import { describe, expect, it } from 'vitest';
import { listComingSlots, readLocalTime, writeSurveyDate } from '../../src/churches/church-times.ts';
import {
  fetchTimes,
  keepTimes,
  PARISH_ADDRESS,
  readKeptTimes,
  readPublishedTimes,
  type ParishDocument,
  type ParishTimes,
} from '../../src/churches/parish-times.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';
import { EVERY_EVENING, goNorth, makeLibrary, NOW, openChurches, PLACE } from './directory-fixtures.ts';
import { readChurchDirectory } from '../../src/churches/church-directory.ts';

const PAGE = 'https://paroisse.example/confessions';
const SATURDAY: ParishTimes = [PAGE, '2026-12-28', [[64, 960, 1020, 0]]];
const LINK: ParishTimes = [PAGE, '2026-12-28', []];

type Entry = ParishDocument['e'][number];
const parish = (id: string, times: ParishTimes, kilometres = 1): Entry => [
  ...([`ember:${id}`, `Paroisse ${id}`, '1 rue Haute', 'Bourg-Inventé', '', 'FR'] as const),
  ...([goNorth(kilometres), PLACE.lon, 0, times] as const),
];
const release = (...entries: Entry[]): ParishDocument => ({
  le: '2026-12-28',
  z: ['Europe/Paris'],
  e: entries,
});
const others = (...entries: Entry[]) => ({ others: { 'churches/paroisses': release(...entries) } });
const publish = (times: Record<string, unknown>, day = '2026-12-30') =>
  JSON.stringify({ version: 1, le: day, e: times });

describe('dans l’annuaire', () => {
  it('une heure lue sur le site, avec le jour où elle l’a été', () => {
    const [church] = openChurches(others(parish('une', SATURDAY))).loadAround(PLACE, 5);
    if (church === undefined) throw new Error('Église absente.');
    expect(church).toMatchObject({ id: 'p-0', source: 'p', url: PAGE });
    expect(listComingSlots(church, readLocalTime('Europe/Paris', NOW), '')[0]).toEqual([
      5,
      960,
      1020,
      undefined,
    ]);
    expect(writeSurveyDate(church, '')).toBe('Horaire lu sur le site de la paroisse le 28 décembre 2026');
  });

  it('sans heure sûre : la page, et rien d’inventé', () => {
    const [church] = openChurches(others(parish('deux', LINK))).loadAround(PLACE, 5);
    expect(church).toMatchObject({ url: PAGE });
    expect(church).not.toHaveProperty('rules');
  });

  it('une église déjà donnée par un autre relevé ne se montre qu’une fois', () => {
    const ember = [{ name: 'Paroisse deux', lat: goNorth(1), rules: [EVERY_EVENING] }];
    const silent = openChurches({ ember, ...others(parish('deux', LINK)) }).loadAround(PLACE, 5);
    expect(
      silent.map(({ source }) => source),
      'l’heure avant le lien',
    ).toEqual(['e']);
    const timed = openChurches({ ember, ...others(parish('deux', SATURDAY)) }).loadAround(PLACE, 5);
    expect(
      timed.map(({ source }) => source),
      'le site avant l’annuaire',
    ).toEqual(['p']);
  });
});

describe('les heures reçues', () => {
  const document = release(parish('une', SATURDAY), parish('deux', LINK, 3));
  const library = makeLibrary({ others: { 'churches/paroisses': document } });
  const receive = async (text: string | null) => {
    const asked: string[] = [];
    const ask = (address: string) => (asked.push(address), Promise.resolve(text));
    const update = await fetchTimes({ document, kept: null, today: '2026-12-31', ask });
    expect(asked, 'l’adresse ne dit rien de la personne').toEqual([PARISH_ADDRESS]);
    return update;
  };
  const listAround = (parishes: Awaited<ReturnType<typeof receive>>) =>
    readChurchDirectory(library, { confessio: null, parishes })?.loadAround(PLACE, 5) ?? [];

  it('remplacent celles du relevé ; un site qui n’en parle plus s’en va', async () => {
    const update = await receive(publish({ 'ember:une': [PAGE, '2026-12-30', [[64, 900, 960, 0]]] }));
    expect(listAround(update).map(({ name, rules }) => [name, rules])).toEqual([
      ['Paroisse une', [[64, 900, 960, 0]]],
    ]);
  });

  it('hors ligne, ou plus vieilles que le relevé : le relevé reste', async () => {
    expect(await receive(null)).toBeNull();
    expect(listAround(await receive(publish({}, '2026-12-01')))).toHaveLength(2);
  });

  it('se demandent une fois par jour, et se gardent', async () => {
    const update = await receive(publish({ 'ember:une': SATURDAY }));
    const { store } = createMemoryStore();
    if (update !== null) keepTimes(store, update);
    const kept = readKeptTimes(store, document);
    expect(kept).toEqual({ ...update, times: { 'ember:une': [...SATURDAY, '', ''] } });
    const ask = () => Promise.reject(new Error('ne doit pas être appelé'));
    expect(await fetchTimes({ document, kept, today: '2026-12-31', ask })).toBeNull();
    expect(
      readKeptTimes(store, { ...document, le: '2027-01-05' }),
      'un nouveau relevé les remplace',
    ).toBeNull();
  });

  it('une ligne fausse est laissée, pas le fichier', () => {
    const wrong = {
      'ember:adresse': ['javascript:alert(1)', '2026-12-30', []],
      'ember:heure': [PAGE, '2026-12-30', [[64, 9000, 0, 0]]],
      'ember:jour': [PAGE, 'hier', []],
    };
    const read = readPublishedTimes(publish({ ...wrong, 'ember:une': SATURDAY }));
    expect(Object.keys(read?.times ?? {})).toEqual(['ember:une']);
    for (const text of ['', '[]', '{"version":2}']) expect(readPublishedTimes(text), text).toBeNull();
  });

  it('une correction vaut aussi pour une église d’Ember', () => {
    const corrected: ParishTimes = ['', '', [[1, 540, 600, 0]], '2026-12-30', 'dans la crypte'];
    const parishes = { base: '', day: '', asked: '', times: { 'ember:saint-paul': corrected } };
    const tile = [
      ...['Saint-Paul', '', 'Bourg-Inventé', '', 'FR', PLACE.lat, PLACE.lon, 0],
      ...['mass-times/church/saint-paul/', '2020-01-01', 0, '', [EVERY_EVENING], 'Avant la messe'],
    ];
    const ember = makeLibrary({ ember: [], others: { 'churches/e0': { z: ['Europe/Paris'], e: [tile] } } });
    const [church] = readChurchDirectory(ember, { confessio: null, parishes })?.loadAround(PLACE, 1) ?? [];
    expect(church).toMatchObject({ rules: [[1, 540, 600, 0, 0, 'dans la crypte']], isCorrected: true });
    expect(church).not.toHaveProperty('indication');
    if (church !== undefined)
      expect(writeSurveyDate(church, '')).toBe('Horaire corrigé le 30 décembre 2026, après un signalement');
  });
});
