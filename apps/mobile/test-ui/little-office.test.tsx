// Le Petit Office de la Sainte Vierge dans l'écran de l'office, avec la vraie base : le choix du livre, sa tête, sa place.
import { act, cleanup, userEvent, within } from '@testing-library/react-native';
import { screen, testRouter } from 'expo-router/testing-library';
import { parseHourPosition } from '../src/preferences/hour-position';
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

const TITLE = 'Petit Office de la Sainte Vierge';
/** Titre de l'office du 23 décembre 2026. */
const DAY_TITLE = 'Feria IV infra Hebdomadam IV Adventus';
const LITTLE_COMPLINE = '/office?livre=vierge&heure=complies';

beforeEach(() => {
  takeReadyPhone();
  resetPage();
});

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const pressTab = (name: string) => userEvent.setup().press(screen.getByRole('tab', { name }));
const getBook = (name: string) => screen.getByRole('radio', { name: `Livre : ${name}` });
const chooseBook = (name: string) => userEvent.setup().press(getBook(name));
const getParts = () => screen.getByRole('button', { name: /^Parties, / });
const getHours = () => within(screen.getByLabelText('Heures du jour')).getAllByRole('button');
const readPlace = () => parseHourPosition(JSON.parse(preferences.get('hour-place.v1') ?? 'null'));

function expectLittleOffice(hour: string) {
  expect(getBook('Petit Office')).toBeChecked();
  expect(screen.getByRole('header', { name: hour })).toBeOnTheScreen();
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  expect(screen.queryByText(DAY_TITLE)).toBeNull();
  // L'heure s'est composée : la page a ses parties et sa barre de lecture.
  expect(screen.queryByText(/pas pu préparer/)).toBeNull();
  expect(getParts()).toBeOnTheScreen();
}

function expectDayOffice(hour: string) {
  expect(getBook('Office du jour')).toBeChecked();
  expect(screen.getByRole('header', { name: hour })).toBeOnTheScreen();
  expect(screen.getByText(DAY_TITLE)).toBeOnTheScreen();
  expect(screen.queryByText(TITLE)).toBeNull();
}

it('l’office du jour s’ouvre d’abord ; le Petit Office, d’une touche, à la même heure, et retour', async () => {
  await openApp('/office');
  expectDayOffice('Sexte');
  await chooseBook('Petit Office');
  expectLittleOffice('Sexte');
  expect(getHours().at(4)).toHaveAccessibleName('Sexte, maintenant');
  expect(getHours().at(4)).toBeSelected();
  await chooseBook('Office du jour');
  expectDayOffice('Sexte');
});

it.each(['Matines', 'Laudes', 'Prime', 'Tierce', 'None', 'Vêpres', 'Complies'])(
  '%s s’ouvre par la grille, dans le même livre',
  async (name) => {
    await openApp('/office?livre=vierge');
    expectLittleOffice('Sexte');
    await press(name);
    expectLittleOffice(name);
    expect(screen.getByRole('header', { name: /^Oraison/ })).toBeOnTheScreen();
  },
);

it('sa tête ne dit ni office du lendemain, ni premières Vêpres', async () => {
  await openApp('/office?livre=vierge&date=2026-12-24&heure=vepres');
  expectLittleOffice('Vêpres');
  expect(screen.queryByText(/^(?:Premières|Secondes) Vêpres/)).toBeNull();
  expect(screen.queryByText('In Nativitate Domini')).toBeNull();
  await press('Vêpres d’aujourd’hui, mercredi 23 décembre');
  expectLittleOffice('Vêpres');
});

it('l’accueil nomme l’office du jour : il y ramène après le Petit Office', async () => {
  await openApp('/');
  await press('Sexte, maintenant');
  await chooseBook('Petit Office');
  expectLittleOffice('Sexte');
  await pressTab('Accueil');
  await press('Sexte, maintenant');
  expectDayOffice('Sexte');
});

it('une adresse ouvre le Petit Office pendant qu’on lit l’office du jour', async () => {
  await openApp('/office?heure=complies');
  expectDayOffice('Complies');
  await act(() => testRouter.setParams({ livre: 'vierge' }));
  expectLittleOffice('Complies');
});

describe('la place de lecture', () => {
  it('se reprend dans son livre, et n’est pas celle de l’office du jour', async () => {
    await openApp(LITTLE_COMPLINE);
    await layOut();
    await readTo(40 * 20);
    const kept = readPlace();
    expect(kept).toMatchObject({ date: '2026-12-23', hour: 'compline', book: 'little-office' });
    // L'autre livre s'ouvre à son début, et ne prend pas la place sans être lu.
    await chooseBook('Office du jour');
    expectDayOffice('Complies');
    expect(getParts()).toHaveAccessibleName(/Début/);
    expect(readPlace()).toEqual(kept);
    await cleanup();
    await openApp('/office');
    await layOut();
    expectLittleOffice('Complies');
    expect(getParts()).not.toHaveAccessibleName(/Début/);
  });

  it('celle de l’office du jour ne s’ouvre pas dans le Petit Office', async () => {
    await openApp('/office?heure=complies');
    await layOut();
    await readTo(40 * 40);
    const kept = readPlace();
    expect(kept).toMatchObject({ hour: 'compline', book: 'day' });
    await cleanup();
    await openApp(LITTLE_COMPLINE);
    expectLittleOffice('Complies');
    expect(getParts()).toHaveAccessibleName(/Début/);
    expect(readPlace()).toEqual(kept);
  });
});
