// Place dans une heure de l'office, avec une mise en page simulée (Jest ne mesure aucune vue) : gardée en lisant, reprise
// même passé minuit, oubliée ailleurs.
import { cleanup, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { parseHourPosition } from '../src/preferences/hour-position';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { openApp, preferences, takeReadyPhone } from './support/phone';
import { layOut, page, readTo, readToEnd, resetPage } from './support/reading-page';

jest.mock(
  '../src/reading/content-ruler',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').rulerModule,
);
jest.mock(
  '../src/reading/use-reading-scroll',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').scrollModule,
);

beforeEach(() => {
  takeReadyPhone();
  resetPage();
  jest.setSystemTime(new Date(2026, 11, 23, 23, 50));
});

const getParts = () => screen.getByRole('button', { name: /^Parties, / });
const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const readPlace = () => parseHourPosition(JSON.parse(preferences.get('hour-place.v1') ?? 'null'));

/** Ouvre l'heure, et s'arrête au quarantième bloc : dans les psaumes. */
async function readPsalms(url = '/office') {
  await openApp(url);
  await layOut();
  await readTo(40 * 40);
}

it('la place se garde, et se reprend passé minuit au même jour, à la même ligne', async () => {
  await readPsalms();
  const kept = readPlace();
  expect(kept).toMatchObject({ date: '2026-12-23', hour: 'compline' });
  expect(kept?.blockId).toMatch(/^psalmody-/);
  await cleanup();
  jest.setSystemTime(new Date(2026, 11, 24, 0, 30));
  await openApp('/office');
  await layOut();
  expect(screen.getByRole('button', { name: /^Mercredi 23 décembre 2026/ })).toBeOnTheScreen();
  expect(getParts()).toHaveAccessibleName(/Psaume/);
  // Le bandeau du bas, pour l'œil seul : une phrase, et non une rangée de mots qu'Android couperait.
  expect(screen.getByText(/^Psaumes · Psaume \d+/, { includeHiddenElements: true })).toBeOnTheScreen();
});

describe('une heure lue jusqu’au bout ne se reprend pas', () => {
  it('Complies dites à 23 h 50 : à 0 h 20, l’onglet et Aujourd’hui ouvrent Matines du jour nouveau', async () => {
    await readPsalms();
    expect(readPlace()).not.toBeNull();
    await readToEnd();
    expect(preferences.get('hour-place.v1')).toBeNull();
    await cleanup();
    jest.setSystemTime(new Date(2026, 11, 24, 0, 20));
    await openApp('/office');
    expect(screen.getByRole('header', { name: 'Matines' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Jeudi 24 décembre 2026/ })).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole('tab', { name: 'Aujourd’hui' }));
    expect(screen.getByRole('button', { name: 'Matines, maintenant' })).toBeOnTheScreen();
  });

  it('remonter la garde de nouveau : on n’avait pas fini', async () => {
    await readPsalms();
    const kept = readPlace();
    await readToEnd();
    await readTo(40 * 40);
    expect(readPlace()).toMatchObject({ hour: 'compline', blockId: kept?.blockId });
  });

  it('la dernière ligne sous la barre du bas n’est pas encore lue', async () => {
    await readPsalms();
    await readTo(page.blockCount * page.blockHeight - 800);
    expect(readPlace()).toMatchObject({ hour: 'compline' });
  });

  it('« Heure suivante », touchée avant l’arrêt de la page, l’oublie aussi', async () => {
    await readPsalms('/office?date=2026-12-23&heure=vepres');
    expect(readPlace()).toMatchObject({ hour: 'vespers' });
    await press('Heure suivante : Complies');
    expect(screen.getByRole('header', { name: 'Complies' })).toBeOnTheScreen();
    expect(readPlace()).toBeNull();
  });
});

it('une autre heure ouverte par la grille, sans la lire, laisse sa place à celle qu’on disait', async () => {
  await readPsalms('/office?date=2026-12-23&heure=vepres');
  const kept = readPlace();
  await press('Laudes');
  expect(screen.getByRole('header', { name: 'Laudes' })).toBeOnTheScreen();
  expect(readPlace()).toEqual(kept);
  await press('Vêpres');
  await layOut();
  expect(getParts()).toHaveAccessibleName(/Psaume/);
});

it('« Reprendre là où j’étais » sur « Non » : rien ne se garde', async () => {
  createSettingsSession(preferences).update({ resumeReading: false });
  await readPsalms();
  expect(readPlace()).toBeNull();
});

it('l’office d’un autre jour, seulement consulté, ne prend pas la place', async () => {
  await readPsalms();
  const kept = readPlace();
  expect(kept).not.toBeNull();
  await cleanup();
  await readPsalms('/office?date=2026-05-06');
  expect(readPlace()).toEqual(kept);
});
