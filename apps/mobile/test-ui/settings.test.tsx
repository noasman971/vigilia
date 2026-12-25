// Réglages : ce qu'un lecteur d'écran en entend, ce qui s'enregistre, et ce qui change à l'écran.
import { cleanup, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { loadSettings } from '../src/preferences/stored-settings';
import { COLORS } from '../src/theme/tokens';
import { openApp, preferences, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

it('les quatre onglets ont un nom, et un seul est choisi', async () => {
  const user = userEvent.setup();
  await openApp();
  const listChosen = () => screen.getAllByRole('tab', { selected: true });
  const names = screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel);
  expect(names).toEqual(['Aujourd’hui', 'Messe', 'Office', 'Prières']);
  expect(listChosen()).toEqual([screen.getByRole('tab', { name: 'Aujourd’hui' })]);
  await user.press(screen.getByRole('tab', { name: 'Office' }));
  expect(listChosen()).toEqual([screen.getByRole('tab', { name: 'Office' })]);
});

it('un interrupteur dit son nom et son état, et enregistre le changement', async () => {
  const user = userEvent.setup();
  await openApp('/reglages');
  const rubrics = () => screen.getByRole('switch', { name: 'Rubriques' });
  expect(rubrics()).toBeChecked();
  expect(rubrics()).toHaveAccessibilityValue({ text: 'Montrées' });
  await user.press(rubrics());
  expect(rubrics()).not.toBeChecked();
  expect(rubrics()).toHaveAccessibilityValue({ text: 'Masquées' });
  expect(loadSettings(preferences).showRubrics).toBe(false);
});

it('la feuille « Aa » change la taille, dit la nouvelle, et la garde', async () => {
  const user = userEvent.setup();
  await openApp('/reglages');
  await user.press(screen.getByRole('button', { name: 'Aa, réglages de lecture' }));
  expect(screen.getByRole('header', { name: 'Réglages de lecture' })).toBeOnTheScreen();

  // Deux fois à l'écran : la feuille, et l'écran Réglages derrière elle. Les deux doivent suivre.
  const [, larger] = screen.getAllByRole('button', { name: 'Plus grand' });
  await user.press(larger!);
  expect(screen.getAllByLabelText('Taille du texte : 22 pt')).toHaveLength(2);
  expect(loadSettings(preferences).prayerSize).toBe(22);

  await user.press(screen.getByRole('button', { name: 'Fermer' }));
  expect(screen.queryByRole('header', { name: 'Réglages de lecture' })).toBeNull();
});

it('« Église » assombrit l’app ; relancée, elle s’ouvre encore ainsi', async () => {
  const user = userEvent.setup();
  const church = () => screen.getByRole('switch', { name: 'Église, lumière très faible' });
  const title = () => screen.getByRole('header', { name: /^Feria IV/ });
  await openApp();
  expect(church()).not.toBeChecked();
  expect(title()).toHaveStyle({ color: COLORS.light.ink });
  await user.press(church());
  expect(church()).toBeChecked();
  expect(title()).toHaveStyle({ color: COLORS.church.ink });

  await cleanup();
  await openApp();
  expect(church()).toBeChecked();
  expect(title()).toHaveStyle({ color: COLORS.church.ink });
});

const ERASE = 'Effacer mes réglages, mes neuvaines et ma place dans la messe et le chapelet';

it('« Effacer » nomme avant et après tout ce qui part, neuvaines et chapelet compris', async () => {
  const user = userEvent.setup();
  const press = (name: string) => user.press(screen.getByRole('button', { name }));
  const novena = { id: 'n1', feast: null, firstDay: '2026-12-20', prayers: [] };
  const kept = {
    'novenas.v1': [novena],
    'rosary-place.v1': { form: 'decades-only', series: 'joyful', step: 4, savedAt: Date.now() },
    'reading-position.v1': {},
  };
  for (const [key, value] of Object.entries(kept)) preferences.set(key, JSON.stringify(value));
  await openApp('/reglages');
  await press(ERASE);
  expect(screen.getByRole('header', { name: `${ERASE} ?` })).toBeOnTheScreen();
  const question = screen.getByText(/^Les réglages reviennent à ceux du départ\./);
  for (const name of [/vos neuvaines/, /votre place dans la messe/, /votre place dans le chapelet/]) {
    expect(question).toHaveTextContent(name);
  }
  await press('Oui, tout effacer');
  expect(
    await screen.findByText(/^Vos réglages, vos neuvaines .* chapelet sont effacés\.$/),
  ).toBeOnTheScreen();
  expect(Object.keys(kept).map((key) => preferences.get(key))).toEqual([null, null, null]);
});

it('« Effacer » dit le résultat une fois la feuille partie, et le redit la fois suivante', async () => {
  const user = userEvent.setup();
  const press = (name: string) => user.press(screen.getByRole('button', { name }));
  const done = 'Vos réglages, vos neuvaines et votre place dans la messe et le chapelet sont effacés.';
  await openApp('/reglages');
  await press(ERASE);
  await press('Oui, tout effacer');
  expect(await screen.findByText(done)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Oui, tout effacer' })).toBeNull();

  // Rouverte, la feuille remet la zone à vide : sans cela, un second effacement ne changerait rien à dire.
  await press(ERASE);
  expect(screen.queryByText(done)).toBeNull();
  await press('Oui, tout effacer');
  expect(await screen.findByText(done)).toBeOnTheScreen();
});
