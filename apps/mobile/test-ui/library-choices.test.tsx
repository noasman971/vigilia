// Prières et Réglages quand l'app a ses textes. Tous sont inventés : le dépôt est public.
import { cleanup, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { loadSettings } from '../src/preferences/stored-settings';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { makeRosaryTexts } from '../test/library/library-database';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
  rosary: makeRosaryTexts(),
});
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

it('Prières : « Dévotions » reste en tête, avant les prières par occasion', async () => {
  await openApp('/prieres');
  const names = screen.getAllByRole('header').flatMap(({ children }) => children);
  expect(names.slice(0, 4)).toEqual(['Prières', 'Dévotions', 'Groupe inventé', 'Chaque jour']);
  await press('Prière pater');
  expect(screen).toHavePathname('/oraison/pater');
});

it('une prière dont le latin n’a pas de source ne montre que son français, sans choix de langue', async () => {
  await openApp('/oraison/pater');
  expect(screen.getAllByRole('radio', { name: /^Langue/ })).toHaveLength(3);
  expect(screen.getByText(/Lorem ipsum/)).toBeOnTheScreen();
  await cleanup();
  await openApp('/oraison/angelus');
  expect(screen.getByText(/Texte inventé angelus/)).toBeOnTheScreen();
  expect(screen.queryByText(/Lorem ipsum/)).toBeNull();
  expect(screen.queryAllByRole('radio', { name: /^Langue/ })).toEqual([]);
});

it('Réglages : la forme du chapelet se choisit dès que ses textes sont là, et sa place repart du début', async () => {
  await openApp('/reglages');
  const forms = () => screen.getAllByRole('radio', { name: /^Forme/ });
  expect(forms()).toHaveLength(2);
  preferences.set('rosary-place.v1', '{}');
  const other = forms().find(({ props }) => !props.accessibilityState.checked)!;
  const former = loadSettings(preferences).rosaryForm;
  await userEvent.setup().press(other);
  expect(loadSettings(preferences).rosaryForm).not.toBe(former);
  expect(preferences.get('rosary-place.v1')).toBeNull();
});
