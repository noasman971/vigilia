// Navigation de la vraie app, avec la vraie base : chaque route s'ouvre, et « Retour » ne perd personne.
import { userEvent } from '@testing-library/react-native';
import { screen, testRouter } from 'expo-router/testing-library';
import type { SearchResult, SearchState } from '../src/search/types';
import { openApp, takeReadyPhone } from './support/phone';

/** Titre de l'accueil le 23 décembre 2026 : le nom latin du jour, donc un jour calculé. */
const TODAY_TITLE = 'Feria IV infra Hebdomadam IV Adventus';

/** Réponse de la recherche. L'index demande FTS5, que le SQLite de Node 22.14 n'a pas. */
const mockChristmasResult: SearchResult = {
  id: 1,
  kind: 'title',
  domain: 'missa',
  file: 'Sancti/12-25m3',
  section: 'Officium',
  title: 'In die Nativitatis Domini',
  excerpt: [{ text: 'In die Nativitatis Domini', isMatch: true }],
  occurrence: { date: '2026-12-25', massNumber: 3, role: 'formulary' },
};
jest.mock('../src/search/use-search', () => ({
  useSearch: (): SearchState => ({
    status: 'ready',
    outcome: { results: [mockChristmasResult], hasMore: false },
    isSearching: false,
  }),
}));

beforeEach(() => void takeReadyPhone());

it.each([
  ['/', TODAY_TITLE],
  // Il est midi.
  ['/office', 'Sexte'],
  ['/prieres', 'Prières'],
  ['/calendrier', 'Décembre 2026'],
  ['/recherche', 'Recherche'],
  ['/reglages', 'Réglages'],
  ['/chapelet', 'Chapelet'],
])('%s s’ouvre par un lien, sous son titre', async (url, title) => {
  await openApp(url);
  expect(screen).toHavePathname(url);
  expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
});

it('/messe s’ouvre par un lien, onglet « Messe » choisi', async () => {
  await openApp('/messe');
  expect(screen).toHavePathname('/messe');
  expect(screen.getByRole('tab', { name: 'Messe' })).toBeSelected();
});

it('« Retour » ramène à l’écran d’avant, pas à l’accueil', async () => {
  const user = userEvent.setup();
  await openApp('/');
  await user.press(screen.getByRole('tab', { name: 'Prières' }));
  await user.press(screen.getByRole('button', { name: /^Chapelet/ }));
  expect(screen).toHavePathname('/chapelet');
  await user.press(screen.getByRole('button', { name: 'Retour' }));
  expect(screen).toHavePathname('/prieres');
  expect(screen.getByRole('tab', { name: 'Prières' })).toBeSelected();
});

it('un lien vers un écran sans onglet garde l’accueil derrière lui', async () => {
  await openApp('/reglages');
  // Le bouton du téléphone, et pas « Retour » : celui-ci irait à l'accueil même sans rien derrière lui.
  expect(testRouter.canGoBack()).toBe(true);
  await testRouter.back('/');
  expect(screen.getByRole('header', { name: TODAY_TITLE })).toBeOnTheScreen();
});

it('un résultat de recherche ouvre sa messe, et ne laisse aucun écran en trop derrière elle', async () => {
  const user = userEvent.setup();
  await openApp('/');
  await user.press(screen.getByRole('button', { name: 'Rechercher' }));
  await user.press(screen.getByRole('button', { name: /^In die Nativitatis Domini/ }));
  expect(screen).toHavePathnameWithParams('/messe?date=2026-12-25&messe=3');
  await testRouter.back('/');
  expect(testRouter.canGoBack()).toBe(false);
});

it('deux appuis de suite n’ouvrent pas deux fois le même écran', async () => {
  const user = userEvent.setup();
  await openApp('/');
  const settings = screen.getByRole('button', { name: 'Réglages' });
  await user.press(settings);
  await user.press(settings);
  await user.press(screen.getByRole('button', { name: 'Retour' }));
  expect(screen).toHavePathname('/');
});

it('deux appuis de suite sur « Retour » ne reculent que d’un écran', async () => {
  const user = userEvent.setup();
  await openApp('/');
  await user.press(screen.getByRole('tab', { name: 'Prières' }));
  await user.press(screen.getByRole('button', { name: /^Chapelet/ }));
  const back = screen.getByRole('button', { name: 'Retour' });
  await user.press(back);
  await user.press(back);
  expect(screen).toHavePathname('/prieres');
});

it('une adresse inconnue ouvre Aujourd’hui', async () => {
  await openApp('/messse');
  expect(screen).toHavePathname('/');
  // Une seule copie des onglets : le premier retour quitte l'app.
  expect(testRouter.canGoBack()).toBe(false);
  expect(screen.getByRole('header', { name: TODAY_TITLE })).toBeOnTheScreen();
});
