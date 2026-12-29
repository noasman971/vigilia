// Navigation de la vraie app, avec la vraie base : chaque route s'ouvre, et « Retour » ne perd personne.
import { cleanup, userEvent } from '@testing-library/react-native';
import { screen, testRouter } from 'expo-router/testing-library';
import type { SearchResult, SearchState } from '../src/search/types';
import { SAMPLE_ROSARY } from '../test/devotions/rosary-sample';
import { deliverLibrary } from './support/library';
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

// Des textes de fantaisie pour le chapelet ; aucune Bible, donc le psautier latin.
deliverLibrary({
  ...{ bibles: [], books: [], readChapter: () => [], readDocument: () => null, rosary: SAMPLE_ROSARY },
  ...{ rows: { all: () => [] }, close: () => undefined },
});

beforeEach(() => void takeReadyPhone());

/** Les titres de l'écran ; l'accueil nomme deux fois son jour, en haut et dans la carte du calendrier. */
const listHeaders = (name: string | RegExp) => screen.queryAllByRole('header', { name });
const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const pressTab = (name: string) => userEvent.setup().press(screen.getByRole('tab', { name }));

it.each([
  ['/', TODAY_TITLE, 'Accueil'],
  ['/bible', 'Psaume 1', 'Bible'],
  ['/decouvrir', 'Découvrir', 'Découvrir'],
  ['/messe', TODAY_TITLE, 'Messe'],
  ['/moi', 'Moi', 'Moi'],
  // Il est midi. L'office et les prières gardent la barre du bas : ils sont sous Découvrir.
  ['/office', 'Sexte', 'Découvrir'],
  ['/prieres', 'Prières', 'Découvrir'],
  ['/angelus', 'Regina cæli', null],
  ['/bible/recherche', 'Chercher dans la Bible', null],
  ['/bible/versets', 'Mes versets', null],
  ['/calendrier', 'Décembre 2026', null],
  ['/chapelet', 'Le chapelet', null],
  ['/chapelets', 'Chapelets', null],
  ['/diocese', 'Diocèse', null],
  ['/evangile', 'L’évangile du jour', null],
  ['/fetes', 'Grandes fêtes', null],
  ['/neuvaine/nouvelle', 'Nouvelle neuvaine', null],
  ['/profil', 'Mon profil', null],
  ['/recherche', 'Chercher', null],
  ['/reglages', 'Réglages', null],
  ['/saison', 'L’Avent', null],
])('%s s’ouvre par un lien, sous son titre, à son onglet', async (url, title, tab) => {
  await openApp(url);
  expect(screen).toHavePathname(url);
  expect(listHeaders(title)).not.toHaveLength(0);
  const chosen = screen.queryAllByRole('tab', { selected: true });
  const names = chosen.map(({ props }) => props.accessibilityLabel);
  // Un écran posé par-dessus garde l'onglet d'où l'on vient ; la recherche et le calendrier n'ont pas la barre.
  if (tab === null) expect(names.length).toBeLessThanOrEqual(1);
  else expect(names).toEqual([tab]);
});

it('la barre mène aux cinq onglets, puis à l’accueil', async () => {
  await openApp('/');
  const addresses = [
    ['Bible', '/bible'],
    ['Découvrir', '/decouvrir'],
    ['Messe', '/messe'],
    ['Moi', '/moi'],
    ['Accueil', '/'],
  ] as const;
  for (const [name, address] of addresses) {
    await pressTab(name);
    expect(screen).toHavePathname(address);
    expect(screen.getByRole('tab', { name })).toBeSelected();
  }
});

it('« Retour » ramène à l’écran d’avant, pas à l’accueil', async () => {
  await openApp('/');
  await pressTab('Découvrir');
  await press('Chapelets');
  await press(/^Le chapelet d’aujourd’hui/);
  expect(screen).toHavePathname('/chapelet');
  await press('Retour');
  expect(screen).toHavePathname('/chapelets');
  await press('Retour');
  expect(screen).toHavePathname('/decouvrir');
  expect(screen.getByRole('tab', { name: 'Découvrir' })).toBeSelected();
});

it('un lien vers un écran sans onglet garde l’accueil derrière lui', async () => {
  await openApp('/reglages');
  // Le bouton du téléphone, et pas « Retour » : celui-ci irait à l'accueil même sans rien derrière lui.
  expect(testRouter.canGoBack()).toBe(true);
  await testRouter.back('/');
  expect(listHeaders(TODAY_TITLE)).not.toHaveLength(0);
});

it('un résultat de recherche ouvre sa messe, et ne laisse aucun écran en trop derrière elle', async () => {
  await openApp('/');
  await pressTab('Découvrir');
  await press('Rechercher');
  await userEvent.setup().type(screen.getByLabelText('Chercher dans l’app'), 'nativitatis');
  await press(/^In die Nativitatis Domini/);
  expect(screen).toHavePathnameWithParams('/messe?date=2026-12-25&messe=3');
  // Derrière la messe : l'onglet d'où l'on vient, puis l'accueil, et plus rien. Ni la recherche, ni d'autres onglets.
  await testRouter.back('/decouvrir');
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

it('l’accueil mène en un geste à la messe, au chapelet, à l’heure du moment et aux prières', async () => {
  for (const [name, address] of [
    ['Messe', '/messe'],
    ['Chapelet', '/chapelet'],
    // Il est midi.
    ['Sexte, maintenant', '/office'],
    ['Prières', '/prieres'],
    ['Réglages', '/reglages'],
  ] as const) {
    await openApp('/');
    await press(name);
    expect(screen).toHavePathname(address);
    await cleanup();
  }
});

it('deux appuis de suite sur « Retour » ne reculent que d’un écran', async () => {
  const user = userEvent.setup();
  await openApp('/decouvrir');
  await press('Chapelets');
  await press(/^Le chapelet d’aujourd’hui/);
  const back = screen.getByRole('button', { name: 'Retour' });
  await user.press(back);
  await user.press(back);
  expect(screen).toHavePathname('/chapelets');
});

it('une adresse inconnue ouvre l’accueil', async () => {
  await openApp('/messse');
  expect(screen).toHavePathname('/');
  // Une seule copie des onglets : le premier retour quitte l'app.
  expect(testRouter.canGoBack()).toBe(false);
  expect(listHeaders(TODAY_TITLE)).not.toHaveLength(0);
});
