// « Où se confesser » : la position demandée une fois, la ville écrite, la messe traditionnelle, et l'horaire remis à jour.
import { act, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { Keyboard, Linking, StyleSheet } from 'react-native';
import { changeDiary } from '../src/companion/use-diary';
import type { PositionPermission } from '../src/screens/churches/position-permission';
import { say } from '../src/ui/brief-notice';
import {
  confessio,
  goNorth,
  makeLibrary,
  PLACE,
  traditional,
  uuid,
} from '../test/churches/directory-fixtures';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { phoneAnswers } from './support/companion-ports';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const mockPhone = {
  permission: 'unasked' as PositionPermission,
  ask: jest.fn<Promise<string | null>, [string]>(),
};
jest.mock('../src/screens/churches/position-permission', () => ({
  readPositionPermission: () => Promise.resolve(mockPhone.permission),
}));
jest.mock('../src/screens/churches/confessio-port', () => ({
  askConfessio: (address: string) => mockPhone.ask(address),
}));

/** Relevé du 23 décembre 2026, jour de ces tests. */
const RELEASE = { le: '2026-12-23', depuis: '2026-12-23T08:00:00.000Z' };
/** Seul fond de carte de la bibliothèque, au premier niveau : celui d'une autre ville. Bourg-Inventé n'en a pas. */
const GROUND = 'map/4/8/8';
const MAPPED_PLACE = { name: 'Autreville', lat: -0.5, lon: 2 };
const churches = makeLibrary({
  confessio: {
    ...{ ...RELEASE, s: [uuid('a')] },
    e: [
      confessio(uuid('1'), { name: 'Église proche', lat: goNorth(1), dates: [1, 600, 660] }),
      confessio(uuid('2'), { name: 'Église lointaine', lat: goNorth(6), dates: [0, 1020, 1080] }),
      confessio(uuid('3'), { name: 'Église du sud', lat: -0.51, dates: [1, 600, 660] }),
    ],
  },
  traditional: {
    x: ['Dimanche à 10 h.'],
    e: [
      traditional(1, 'IBP', { name: 'Oratoire inventé', lat: goNorth(8), sentences: [0] }),
      traditional(2, 'FSSP', { name: 'Chapelle inventée', lat: goNorth(24) }),
      traditional(3, '', { name: 'Chapelle sans mention', lat: goNorth(0.1) }),
    ],
  },
  quiet: [
    { id: uuid('8'), name: 'Église muette', lat: goNorth(0.4) },
    { id: uuid('9'), name: 'Autre église muette', lat: goNorth(5) },
  ],
  localMass: [{ name: 'Chapelle d’ailleurs', lat: goNorth(12), rite: 1, rules: [[127, 1020, 1080]] }],
  others: { 'churches/c-towns': ['Bourg-Inventé|00000|48|2|3'] },
});
deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => (name === GROUND ? {} : churches.readDocument(name)),
});

const NOT_AVAILABLE = { status: 'unavailable' } as const;
beforeEach(() => {
  takeReadyPhone();
  say('');
  mockPhone.permission = 'unasked';
  mockPhone.ask.mockReset();
  mockPhone.ask.mockResolvedValue(null);
  phoneAnswers.position = () => Promise.resolve(NOT_AVAILABLE);
});
afterEach(() => jest.restoreAllMocks());

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)));
const open = async (url = '/eglises') => {
  await openApp(url);
  await settle();
};
const press = async (role: 'button' | 'switch' | 'radio', name: string | RegExp) => {
  await userEvent.setup().press(screen.getByRole(role, { name }));
  await settle();
};
const chooseTown = (place = PLACE) => changeDiary((diary) => ({ ...diary, place }));

it('demande la position à la première ouverture, dit pourquoi, et montre l’église la plus proche', async () => {
  let answer = (_position: { status: 'found'; lat: number; lon: number }): void => undefined;
  phoneAnswers.position = () => new Promise((resolve) => (answer = resolve));
  await open();
  expect(screen.getByText(/Votre position ne quitte pas ce téléphone\.$/)).toBeOnTheScreen();
  expect(screen.queryByText(/Montréal/)).toBeNull();
  answer({ status: 'found', lat: 48, lon: 2 });
  await settle();
  expect(screen.getByText('L’église la plus proche de vous où l’on confesse bientôt')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Église proche' })).toBeOnTheScreen();
});

it('après un refus, ne redemande pas : elle demande la ville, et la garde', async () => {
  mockPhone.permission = 'refused';
  phoneAnswers.position = jest.fn(() => Promise.resolve(NOT_AVAILABLE));
  await open();
  expect(phoneAnswers.position).not.toHaveBeenCalled();
  expect(screen.getByText(/^Écrivez votre ville/)).toBeOnTheScreen();
  await userEvent.setup().type(screen.getByLabelText('Ville, code postal ou église'), 'bourg');
  const closeKeyboard = jest.spyOn(Keyboard, 'dismiss');
  await press('button', /^Bourg-Inventé/);
  expect(closeKeyboard).toHaveBeenCalled();
  expect(screen.getByText(/^L’église la plus proche de Bourg-Inventé/)).toBeOnTheScreen();
  expect(preferences.get('diary.v1') ?? '').not.toBe('');
});

it('« Messe traditionnelle » : chaque lieu dit sa communauté ; un lieu qui n’en nomme pas n’y est pas', async () => {
  chooseTown();
  await open();
  await press('switch', 'Messe traditionnelle');
  await press('button', 'Chercher plus loin');
  expect(screen.getAllByRole('button', { name: /Oratoire inventé.*\(IBP\)/s })).not.toEqual([]);
  expect(screen.getByRole('button', { name: /Chapelle inventée.*\(FSSP\)/s })).toBeOnTheScreen();
  // LocalMass dit la messe traditionnelle, sans dire par qui.
  const other = { name: /Chapelle d’ailleurs.*communauté non indiquée/s };
  expect(screen.getByRole('button', other)).toBeOnTheScreen();
  expect(screen.queryByText('Chapelle sans mention')).toBeNull();
});

it('la fiche d’un lieu : ses offices, d’où il vient, et l’app de cartes du téléphone', async () => {
  const openLink = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  await open('/eglise/node-1');
  expect(screen.getByText('Messe traditionnelle, Institut du Bon-Pasteur (IBP)')).toBeOnTheScreen();
  expect(screen.getByText('Offices annoncés')).toBeOnTheScreen();
  expect(screen.getByText('Lieu : © les contributeurs d’OpenStreetMap')).toBeOnTheScreen();
  await press('button', 'Itinéraire');
  expect(openLink).toHaveBeenCalledWith(expect.stringMatching(/^geo:/));
});

describe('la carte', () => {
  const map = { name: /^Carte des églises/ };

  it('a son fond : elle se montre, et ses sources se lisent depuis elle, pas au pied de l’écran', async () => {
    chooseTown(MAPPED_PLACE);
    await open();
    expect(screen.getByLabelText(map.name)).toBeOnTheScreen();
    expect(screen.queryByText(/ODbL/)).toBeNull();
    expect(screen.queryByText('Sources des horaires')).toBeNull();
    await press('button', /^© OpenStreetMap/);
    expect(screen.getByText(/^Horaires : Confessio, au .*\(ODbL\)$/)).toBeOnTheScreen();
    expect(screen.getByText('Fond de carte : OpenFreeMap')).toBeOnTheScreen();
  });

  it('n’a pas de fond : la liste seule, rangée par distance, sans carte ni crédit de fond', async () => {
    chooseTown();
    await open();
    expect(screen.queryByLabelText(map.name)).toBeNull();
    expect(screen.queryByText(/OpenStreetMap/)).toBeNull();
    expect(screen.queryByText(/carte/i)).toBeNull();
    const names = () =>
      screen.getAllByRole('button', { name: /^Église (proche|lointaine).*Confession : /s }).length;
    expect(names()).toBe(2);
    await press('button', 'Sources des horaires');
    expect(screen.getByText(/^Horaires : Confessio, au .*\(ODbL\)$/)).toBeOnTheScreen();
    expect(screen.queryByText(/OpenFreeMap|OpenMapTiles|Carte/)).toBeNull();
  });

  it('sans elle, « Chercher plus loin » élargit la liste', async () => {
    chooseTown();
    await open();
    expect(screen.queryByText('Chapelle d’ailleurs')).toBeNull();
    await press('button', 'Chercher plus loin');
    expect(screen.getByText('Chapelle d’ailleurs')).toBeOnTheScreen();
  });
});

it('chaque heure dit qu’elle est celle d’une confession, et de quand est le relevé', async () => {
  chooseTown();
  await open();
  const hours = screen
    .getAllByText(/\d+\sh(\s\d+)?/)
    .map(({ props }) => String(props.children).replaceAll(/\s/gu, ' '));
  expect(hours.length).toBeGreaterThan(2);
  expect(hours.filter((words) => !words.startsWith('Confession : '))).toEqual([]);
  // Dans la proposition, puis en tête de la liste.
  expect(screen.getAllByText(/^Horaire de Confessio au 23 décembre 2026/)).toHaveLength(2);
});

describe('une église sans horaire connu', () => {
  it('se dit la plus proche, à part de celle où l’on confesse', async () => {
    chooseTown();
    await open();
    const nearer = { name: /Plus près encore, à 400 m.*Église muette.*à demander sur place/s };
    expect(screen.getByRole('button', nearer)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: '2 églises sans heure connue' })).toBeOnTheScreen();
    expect(screen.getByText('Autre église muette')).toBeOnTheScreen();
    await press('radio', /24 décembre/);
    expect(screen.queryByText('Autre église muette')).toBeNull();
  });

  it('se trouve par son nom, et sa fiche dit de demander sur place', async () => {
    chooseTown();
    await open();
    await userEvent.setup().type(screen.getByLabelText('Ville, code postal ou église'), 'autre église');
    await press('button', /^Autre église muette/);
    expect(screen.getByText('Heures de confession à demander sur place.')).toBeOnTheScreen();
    expect(
      screen.getByText(/ne connaît pas d’horaire pour cette église, au 23 décembre 2026/),
    ).toBeOnTheScreen();
  });
});

it('chaque jour à choisir a au moins 44 points', async () => {
  chooseTown();
  await open();
  const days = screen.getAllByRole('radio').map(({ props }) => StyleSheet.flatten(props.style));
  expect(days).toHaveLength(8);
  for (const day of days) {
    expect(day).toMatchObject({ minWidth: 44 });
    expect(Number(day.minHeight)).toBeGreaterThanOrEqual(44);
  }
  // Le téléphone des tests est assez large pour huit cases ; `countDayColumns` s'essaie à part.
  expect(new Set(days.map(({ flexBasis }) => flexBasis))).toEqual(new Set(['11%']));
});

it('met l’horaire à jour en arrière-plan, sans dire où l’on est, une fois par jour', async () => {
  chooseTown();
  const events = [{ church_uuid: uuid('1'), events: [{ start: '2026-12-23T20:00:00', end: null }] }];
  const row = { website_uuid: uuid('a'), updated_at: '2026-12-23T09:00:00Z', events_by_churches: events };
  mockPhone.ask.mockResolvedValue(JSON.stringify([{ ...row, schedules_by_churches: [] }]));
  await open();
  expect(screen.getAllByText(/^Confession : aujourd’hui à partir de 20/).length).toBeGreaterThan(0);
  expect(mockPhone.ask.mock.calls).toEqual([
    [expect.stringMatching(/schedulings\?limit=100&offset=0&updated_from=2026-12-23T08%3A00%3A00\.000Z$/)],
  ]);
  expect(preferences.get('churches-update.v1')).not.toBeNull();
  await open();
  expect(mockPhone.ask).toHaveBeenCalledTimes(1);
});

it('une mise à jour coupée reprend dès que l’on revient, le jour même', async () => {
  const page = Array(100).fill({ website_uuid: uuid('b'), updated_at: '2026-12-24T09:00:00Z' });
  const empty = { schedules_by_churches: [], events_by_churches: [] };
  // Un autre jour que l'essai d'avant : l'app retient le jour où elle a tout reçu.
  jest.setSystemTime(new Date(2026, 11, 24, 12));
  chooseTown();
  mockPhone.ask.mockResolvedValueOnce(JSON.stringify(page.map((row) => ({ ...row, ...empty }))));
  await open();
  // Une page, puis le réseau se coupe.
  expect(mockPhone.ask).toHaveBeenCalledTimes(2);
  mockPhone.ask.mockResolvedValue('[]');
  await open();
  expect(mockPhone.ask).toHaveBeenCalledTimes(3);
  expect(mockPhone.ask.mock.calls[2]?.[0]).toContain('updated_from=2026-12-24T09%3A00%3A00.000Z');
  await open();
  expect(mockPhone.ask).toHaveBeenCalledTimes(3);
});
