// Écran Prières et page d'une prière, avec la vraie base : liste, texte, source, clé inconnue, texte absent.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { PRAYERS } from '../src/devotions/prayer-catalogue';
import * as textAddress from '../src/devotions/text-address';
import { MISSING_PASSAGE_TEXT } from '../src/prayer-text/display-blocks';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { openApp, preferences, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

it('la liste montre chaque prière du catalogue, sous le nom de son groupe', async () => {
  await openApp('/prieres');
  for (const { title } of PRAYERS) expect(screen.getByRole('button', { name: title })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'À la Vierge' })).toBeOnTheScreen();
  expect(screen.queryByText(/plus tard|prochainement/)).toBeNull();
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

it('« Source » dit d’où vient le texte, « Aa » ouvre les réglages de lecture', async () => {
  const user = userEvent.setup();
  await openApp('/priere/salve-regina');
  await user.press(screen.getByRole('button', { name: 'Source : Salve Regina' }));
  expect(screen.getByText(/Psalterium\/Mariaant \[Postpentecost\]/)).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Fermer' }));
  await user.press(screen.getByRole('button', { name: 'Aa, réglages de lecture' }));
  expect(screen.getByRole('header', { name: 'Réglages de lecture' })).toBeOnTheScreen();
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
  expect(screen.getByRole('tab', { name: 'Prières' })).toBeSelected();
});

it('un texte absent de la base est dit absent, sous le nom de la prière', async () => {
  jest.spyOn(textAddress, 'readTextAt').mockReturnValue(null);
  await openApp('/priere/salve-regina');
  expect(screen.getByRole('header', { name: 'Salve Regina' })).toBeOnTheScreen();
  expect(screen.getByLabelText(MISSING_PASSAGE_TEXT)).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Salve, Regína/)).toBeNull();
  jest.restoreAllMocks();
});
