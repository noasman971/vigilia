// Écran Prières et page d'une prière, avec la vraie base : liste, texte, source, clé inconnue, texte absent.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { StyleSheet, type ViewStyle } from 'react-native';
import { PRAYERS } from '../src/devotions/prayer-catalogue';
import * as textAddress from '../src/devotions/text-address';
import type { WindowSize } from '../src/layout/screen-shape';
import { PERSONAL_KEY } from '../src/personal/personal';
import { MISSING_PASSAGE_TEXT } from '../src/prayer-text/display-blocks';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const PHONE: WindowSize = { width: 411, height: 914, fontScale: 1 };
let mockWindow = PHONE;
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockWindow }));

beforeEach(() => {
  takeReadyPhone();
  mockWindow = PHONE;
});

it('la liste montre chaque prière du catalogue, sous le nom de son groupe', async () => {
  await openApp('/prieres');
  for (const { title } of PRAYERS) expect(screen.getByRole('button', { name: title })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'À la Vierge' })).toBeOnTheScreen();
  expect(screen.queryByText(/plus tard|prochainement/)).toBeNull();
});

it('« Dévotions » vient en tête des listes', async () => {
  await openApp('/prieres');
  const names = screen.getAllByRole('header').flatMap(({ children }) => children);
  expect(names.slice(0, 3)).toEqual(['Prières', 'Dévotions', 'Chaque jour']);
});

it.each([
  ['Chapelet', '/chapelet'],
  ['Angélus et Regina cæli', '/angelus'],
  ['Nouvelle neuvaine', '/neuvaine/nouvelle'],
])('« %s », sous « Dévotions », ouvre son écran d’une touche', async (name, path) => {
  await openApp('/prieres');
  expect(screen.getByRole('header', { name: 'Dévotions' })).toBeOnTheScreen();
  await userEvent.setup().press(screen.getByRole('button', { name }));
  expect(screen).toHavePathname(path);
});

it('l’écran n’a pas d’onglet : on l’atteint par sa carte de Découvrir, et par l’accueil', async () => {
  const user = userEvent.setup();
  await openApp('/');
  await user.press(screen.getByRole('button', { name: 'Prières' }));
  expect(screen).toHavePathname('/prieres');
  await user.press(screen.getByRole('tab', { name: 'Découvrir' }));
  expect(screen).toHavePathname('/decouvrir');
  await user.press(screen.getByRole('button', { name: 'Prières' }));
  expect(screen).toHavePathname('/prieres');
});

it.each([
  ['Prière du matin', 'matin', 'Jam lucis', 'Soir', 'Prière du soir'],
  ['Prière du soir', 'soir', 'Te lucis', 'Matin', 'Prière du matin'],
] as const)(
  '« %s » ouvre son moment ; l’autre est à une touche',
  async (title, moment, own, otherWord, other) => {
    const user = userEvent.setup();
    await openApp('/prieres');
    await user.press(screen.getByRole('button', { name: new RegExp(`^${title}`) }));
    expect(screen).toHavePathname(`/moment/${moment}`);
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Signe de la croix' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: own })).toBeOnTheScreen();
    await user.press(screen.getByRole('radio', { name: `Moment : ${otherWord}` }));
    expect(screen.getByRole('header', { name: other })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: own })).toBeNull();
  },
);

it('la prière du moment a un cadre rouge ; le lecteur d’écran le dit d’un mot', async () => {
  const listNames = () =>
    ['Prière du matin', 'Prière du soir'].map(
      (title) => screen.getByRole('button', { name: new RegExp(`^${title}`) }).props.accessibilityLabel,
    );
  jest.setSystemTime(new Date(2026, 11, 23, 8));
  await openApp('/prieres');
  expect(listNames()).toEqual([expect.stringMatching(/^Prière du matin, .+, maintenant$/), undefined]);
  await screen.unmount();
  jest.setSystemTime(new Date(2026, 11, 23, 21));
  await openApp('/prieres');
  expect(listNames()).toEqual([undefined, expect.stringMatching(/^Prière du soir, .+, maintenant$/)]);
});

it('matin et soir : côte à côte à 100 %, une carte par ligne sur toute la largeur à 200 %', async () => {
  const readStyles = () => {
    const card = screen.getByRole('button', { name: /^Prière du matin/ });
    return [card.parent, card].map((view) => StyleSheet.flatten<ViewStyle>(view?.props.style));
  };
  await openApp('/prieres');
  const [row, half] = readStyles();
  expect(row).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' });
  expect(half?.maxWidth).toBe('48.5%');
  await screen.unmount();
  mockWindow = { ...PHONE, fontScale: 2 };
  await openApp('/prieres');
  const [column, whole] = readStyles();
  // Une colonne qui passe à la ligne donnerait aux cartes la largeur de leurs mots, et une hauteur fausse.
  expect(column?.gap).toBeGreaterThan(0);
  expect(column?.flexDirection ?? 'column').toBe('column');
  expect(column?.flexWrap ?? 'nowrap').toBe('nowrap');
  expect(whole?.maxWidth).toBeUndefined();
});

it('une prière s’ouvre, se lit en entier, et « Retour » ramène à la liste', async () => {
  const user = userEvent.setup();
  await openApp('/prieres');
  await user.press(screen.getByRole('button', { name: 'Salve Regina' }));
  expect(screen).toHavePathname('/priere/salve-regina');
  expect(screen.getByRole('header', { name: 'Salve Regina' })).toBeOnTheScreen();
  // Première et dernière lignes de la section, dites en latin.
  expect(screen.getByLabelText(/^Salve, Regína/)).toBeOnTheScreen();
  expect(screen.getByLabelText(/Amen\.?$/)).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Retour' }));
  expect(screen).toHavePathname('/prieres');
});

it.each([
  ['/priere/asperges', /Aspérges me,/, ['Asperges me']],
  ['/priere/vidi-aquam', /Vidi aquam egred/, ['Vidi aquam']],
  ['/neuvaine/n1', /Aspérges me,/, ['Neuvaine', 'Quatrième jour', 'Asperges me', 'Vidi aquam']],
])('%s : le nom de la prière se montre et se dit une seule fois', async (address, antiphon, headers) => {
  const novena = { id: 'n1', feast: null, firstDay: '2026-12-20', prayers: ['asperges', 'vidi-aquam'] };
  preferences.set('novenas.v1', JSON.stringify([novena]));
  await openApp(address);
  for (const name of headers) expect(screen.getAllByRole('header', { name })).toHaveLength(1);
  expect(screen.getAllByRole('header')).toHaveLength(headers.length);
  // L'antienne, elle, est là : seul le titre redit a disparu.
  expect(screen.getAllByLabelText(antiphon).length).toBeGreaterThan(0);
});

it('le cœur garde la prière, et l’ôte d’une seconde touche', async () => {
  const user = userEvent.setup();
  const readFavourites = () => JSON.parse(preferences.get(PERSONAL_KEY) ?? '{}').favourites;
  await openApp('/priere/salve-regina');
  await user.press(screen.getByRole('button', { name: 'Favori' }));
  expect(screen.getByRole('button', { name: 'Favori' })).toBeSelected();
  expect(readFavourites()).toEqual([{ kind: 'prayer', id: 'salve-regina' }]);
  await user.press(screen.getByRole('button', { name: 'Favori' }));
  expect(screen.getByRole('button', { name: 'Favori' })).not.toBeSelected();
  expect(readFavourites()).toEqual([]);
});

it('« Source » dit d’où vient le texte, le bouton du haut ouvre les réglages de lecture', async () => {
  const user = userEvent.setup();
  await openApp('/priere/salve-regina');
  await user.press(screen.getByRole('button', { name: 'Source : Salve Regina' }));
  expect(screen.getByText(/Psalterium\/Mariaant \[Postpentecost\]/)).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Fermer' }));
  await user.press(screen.getByRole('button', { name: 'Réglages de lecture' }));
  expect(screen.getByRole('header', { name: 'Réglages' })).toBeOnTheScreen();
});

it.each([
  [true, 1],
  [false, 0],
])('le réglage « Rubriques » vaut aussi ici : %s', async (showRubrics, count) => {
  createSettingsSession(preferences).update({ showRubrics });
  await openApp('/priere/ave-maris-stella');
  expect(screen.queryAllByLabelText(/^Rubrique : /)).toHaveLength(count);
  expect(screen.getByLabelText(/^Ave,? maris stella/i)).toBeOnTheScreen();
});

it('une clé inconnue ramène à la liste', async () => {
  await openApp('/priere/priere-d-une-autre-version');
  expect(screen).toHavePathname('/prieres');
  expect(screen.getByRole('tab', { name: 'Découvrir' })).toBeSelected();
});

it('un texte absent de la base est dit absent, sous le nom de la prière', async () => {
  jest.spyOn(textAddress, 'readTextAt').mockReturnValue(null);
  await openApp('/priere/salve-regina');
  expect(screen.getByRole('header', { name: 'Salve Regina' })).toBeOnTheScreen();
  expect(screen.getByLabelText(MISSING_PASSAGE_TEXT)).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Salve, Regína/)).toBeNull();
  jest.restoreAllMocks();
});
