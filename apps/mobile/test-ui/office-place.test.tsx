// Place dans une heure de l'office, avec une mise en page simulée (Jest ne mesure aucune vue) : gardée en lisant, reprise
// même passé minuit, oubliée ailleurs.
import { cleanup } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { parseHourPosition } from '../src/preferences/hour-position';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { openApp, preferences, takeReadyPhone } from './support/phone';
import { layOut, readTo, resetPage } from './support/reading-page';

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
