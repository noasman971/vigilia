// L'accueil : le jour, sa messe, le calendrier de la carte, et les prières du moment. Chaque touche mène où elle le dit.
import { act, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { HERO_PADDING } from '../src/screens/today/hero-sizes';
import { openApp, takeReadyPhone } from './support/phone';

const PHONE: WindowSize = { width: 390, height: 844, fontScale: 1 };
let mockWindow = PHONE;
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockWindow }));

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

beforeEach(() => {
  takeReadyPhone();
  mockWindow = PHONE;
});

it('la carte ouvre un autre jour, dit sa fête, et mène à sa messe', async () => {
  await openApp();
  const noel = () =>
    screen.getByRole('button', { name: /^Vendredi 25 décembre, In Nativitate Domini, blanc$/ });
  expect(screen.getByRole('button', { name: /^Aujourd’hui, Mercredi 23 décembre, / })).toBeSelected();
  expect(screen.queryByRole('button', { name: 'Aujourd’hui' })).toBeNull();

  await userEvent.setup().press(noel());
  expect(noel()).toBeSelected();
  // Le jour choisi est celui de tout l'accueil : le haut de la page, et la carte.
  expect(screen.getAllByRole('header', { name: 'In Nativitate Domini' })).toHaveLength(2);
  // La carte et la section écrivent la date avec son année.
  expect(screen.getAllByText('Vendredi 25 décembre 2026')).toHaveLength(2);
  expect(screen.getByText('Trois messes')).toBeOnTheScreen();
  await press('Lire la messe');
  expect(screen).toHavePathname('/messe');
  expect(screen).toHaveSearchParams({ date: '2026-12-25' });
});

it('la date du jour, année comprise, ouvre le calendrier', async () => {
  await openApp();
  expect(screen.getByText(/^Mercredi 23 décembre 2026, violet, /)).toBeOnTheScreen();
  await press(/^Mercredi 23 décembre 2026, violet, /);
  expect(screen).toHavePathname('/calendrier');
});

it('à 200 %, la bande de la date garde à droite la marge de gauche', async () => {
  mockWindow = { width: 411, height: 914, fontScale: 2 };
  await openApp();
  const pill = screen.getByText(/^Mercredi 23 décembre 2026, violet, /).parent;
  expect(StyleSheet.flatten(pill?.props.style)).toMatchObject({ maxWidth: 411 - 2 * HERO_PADDING });
});

it('un autre jour choisi : ni « Aujourd’hui », ni « Demain »', async () => {
  await openApp();
  expect(screen.getByRole('header', { name: 'Aujourd’hui' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Demain, In Vigilia Nativitatis/ })).toBeOnTheScreen();

  await press(/^Vendredi 25 décembre, In Nativitate/);
  expect(screen.queryByRole('header', { name: 'Aujourd’hui' })).toBeNull();
  expect(screen.getByRole('header', { name: 'Vendredi 25 décembre 2026' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Demain/ })).toBeNull();
  expect(screen.getByRole('button', { name: /^Samedi 26 décembre 2026, S\. Stephani/ })).toBeOnTheScreen();
});

it('la semaine, le mois, et le retour à aujourd’hui', async () => {
  await openApp();
  const countDays = () =>
    screen.getAllByRole('button', { name: /^(Aujourd’hui, )?[A-Za-z]+ \d+(er)? [a-zéû]+, / }).length;
  expect(countDays()).toBe(7);
  await press('Semaine suivante');
  expect(screen.getByRole('button', { name: /^Mercredi 30 décembre, / })).toBeSelected();

  await press('Voir le mois');
  // Décembre 2026 va du mardi au jeudi : cinq semaines du dimanche au samedi.
  expect(countDays()).toBe(35);
  await press('Mois suivant');
  expect(screen.getByRole('header', { name: 'Janvier 2027' })).toBeOnTheScreen();
  await press('Aujourd’hui');
  expect(screen.getByRole('header', { name: 'Décembre 2026' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Aujourd’hui, Mercredi 23 décembre, / })).toBeSelected();
  await press('Voir la semaine');
  expect(countDays()).toBe(7);
});

it.each([
  [8, 'Bonjour', 'Prière du matin', /^Laudes/],
  [21, 'Bonsoir', 'Prière du soir', 'Complies, maintenant'],
])('à %i heures : « %s », et les prières de ce moment', async (hour, greeting, first, row) => {
  jest.setSystemTime(new Date(2026, 11, 23, hour));
  await openApp();
  expect(screen.getByText(greeting)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: first })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: row })).toBeOnTheScreen();
});

it('minuit passé, l’app restée ouverte : l’accueil passe au jour nouveau', async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 59));
  await openApp();
  expect(screen.getAllByRole('header', { name: /^Feria IV/ }).length).toBeGreaterThan(0);
  await act(async () => void jest.advanceTimersByTime(2 * 60_000));
  expect(screen.getByRole('button', { name: /^Aujourd’hui, Jeudi 24 décembre, / })).toBeOnTheScreen();
  expect(screen.getAllByRole('header', { name: 'In Vigilia Nativitatis Domini' }).length).toBeGreaterThan(0);
});
