// Angélus et Regina cæli sans la bibliothèque, avec la vraie base : la page est celle du Regina cæli, toute l'année, et ne
// dit jamais qu'un texte manque. Avec son texte : angelus-library.test.tsx.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { openApp, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

const EASTER = new Date(2027, 2, 28, 12);
const press = (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));

/** La page du Regina cæli, sans choix ni mot sur un texte absent. */
function expectReginaAlone() {
  expect(screen.getByRole('header', { name: 'Regina cæli' })).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Regína cæli/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Source : Regina cæli' })).toBeOnTheScreen();
  expect(screen.queryAllByRole('radio')).toEqual([]);
  expect(screen.queryByText(/n’est pas dans/)).toBeNull();
}

it('en Avent, « Angélus et Regina cæli » s’ouvre sur le Regina cæli, et le choix se masque', async () => {
  await openApp('/prieres');
  await press('Angélus et Regina cæli');
  expect(screen).toHavePathname('/angelus');
  expectReginaAlone();
});

it('au temps pascal, le même écran', async () => {
  jest.setSystemTime(EASTER);
  await openApp('/angelus');
  expectReginaAlone();
});

it('au temps pascal, l’accueil mène au Regina cæli d’une touche', async () => {
  jest.setSystemTime(EASTER);
  await openApp('/');
  await press('Regina cæli');
  expect(screen).toHavePathname('/angelus');
  expectReginaAlone();
});
