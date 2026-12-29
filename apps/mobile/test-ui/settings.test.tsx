// Réglages : ce qu'un lecteur d'écran en entend, ce qui s'enregistre, et ce qui change à l'écran.
import { act, cleanup, fireEvent, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { PRAYER_SIZES } from '../src/preferences/settings';
import { createSettingsSession, loadSettings } from '../src/preferences/stored-settings';
import { COLORS } from '../src/theme/tokens';
import { openApp, preferences, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

it('les cinq onglets ont un nom, et un seul est choisi', async () => {
  const user = userEvent.setup();
  await openApp();
  const listChosen = () => screen.getAllByRole('tab', { selected: true });
  const names = screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel);
  expect(names).toEqual(['Accueil', 'Bible', 'Découvrir', 'Messe', 'Moi']);
  expect(listChosen()).toEqual([screen.getByRole('tab', { name: 'Accueil' })]);
  await user.press(screen.getByRole('tab', { name: 'Moi' }));
  expect(listChosen()).toEqual([screen.getByRole('tab', { name: 'Moi' })]);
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

it('la feuille de lecture change la taille, dit la nouvelle, et la garde ; les Réglages la suivent', async () => {
  const user = userEvent.setup();
  await openApp('/messe');
  const letter = (name: string) => screen.getByRole('radio', { name: `Taille du texte : ${name}` });
  await user.press(screen.getByRole('button', { name: 'Réglages de lecture' }));
  expect(screen.getByRole('header', { name: 'Réglages' })).toBeOnTheScreen();
  expect(letter('Moyenne')).toBeChecked();

  await user.press(letter('Très grande'));
  expect(letter('Très grande')).toBeChecked();
  expect(letter('Moyenne')).not.toBeChecked();
  expect(loadSettings(preferences).prayerSize).toBe(28);

  await user.press(screen.getByRole('button', { name: 'Fermer' }));
  expect(screen.queryByRole('header', { name: 'Réglages' })).toBeNull();

  await cleanup();
  await openApp('/reglages');
  expect(getSlider()).toHaveAccessibilityValue({ text: '28 pt' });
});

it('« Clair ou sombre, comme le téléphone » vient avant tout le reste ; l’éteindre garde la lumière du moment', async () => {
  const user = userEvent.setup();
  await openApp('/reglages');
  const phoneLight = () => screen.getByRole('switch', { name: 'Clair ou sombre, comme le téléphone' });
  const controls = screen.root!.queryAll(
    ({ props }) => props.accessibilityRole === 'switch' || props.accessibilityRole === 'radio',
  );
  expect(controls[0]!.props.accessibilityLabel).toBe('Clair ou sombre, comme le téléphone');
  expect(phoneLight()).toBeChecked();
  await user.press(phoneLight());
  expect(loadSettings(preferences).theme).toBe('light');
  await user.press(phoneLight());
  expect(loadSettings(preferences).theme).toBe('system');
});

it('une seule police : ni « Lettre » ici, ni dans la feuille de lecture ; l’interligne reste, à la messe aussi', async () => {
  const user = userEvent.setup();
  const listLeadings = () => screen.getAllByRole('radio', { name: /^Interligne/ });
  await openApp('/reglages');
  expect(screen.queryAllByLabelText(/^Lettre/)).toEqual([]);
  expect(listLeadings().length).toBeGreaterThan(1);
  for (const address of ['/priere/salve-regina', '/messe', '/office']) {
    await cleanup();
    await openApp(address);
    await user.press(screen.getByRole('button', { name: 'Réglages de lecture' }));
    expect(screen.queryAllByLabelText(/^Lettre/)).toEqual([]);
    expect(listLeadings().length).toBeGreaterThan(1);
  }
  await user.press(screen.getByRole('radio', { name: 'Interligne : Large' }));
  expect(loadSettings(preferences).leading).toBe('wide');
});

it('« Mystères lumineux », au chapelet : « Non » au départ, et le choix se garde', async () => {
  const user = userEvent.setup();
  await openApp('/reglages');
  const luminous = () => screen.getByRole('switch', { name: 'Mystères lumineux' });
  expect(luminous()).toHaveAccessibilityValue({ text: 'Non' });
  // Sans le document du chapelet, la forme ne changerait rien : elle ne se montre pas.
  expect(screen.queryAllByLabelText(/^Forme/)).toEqual([]);
  await user.press(luminous());
  expect(luminous()).toHaveAccessibilityValue({ text: 'Oui' });
  expect(loadSettings(preferences).showLuminousMysteries).toBe(true);
});

/** Curseur de la taille, dans l'écran Réglages. */
const getSlider = () => screen.getByRole('adjustable', { name: 'Taille du texte' });

it('la taille se règle au doigt, et par les gestes du lecteur d’écran, d’un bout à l’autre', async () => {
  await openApp('/reglages');
  const step = (actionName: string) =>
    fireEvent(getSlider(), 'accessibilityAction', { nativeEvent: { actionName } });
  expect(getSlider()).toHaveAccessibilityValue({ text: '20 pt' });
  await step('increment');
  expect(getSlider()).toHaveAccessibilityValue({ text: '22 pt' });
  expect(loadSettings(preferences).prayerSize).toBe(22);

  // Neuf tailles, de 16 à 40 : au bout, le geste ne fait plus rien.
  for (let count = 0; count < 9; count += 1) await step('increment');
  expect(loadSettings(preferences).prayerSize).toBe(40);
  for (let count = 0; count < 9; count += 1) await step('decrement');
  expect(loadSettings(preferences).prayerSize).toBe(16);

  // Un doigt posé au milieu d'un curseur de 300 dp, dont le bouton en prend 28 : la cinquième des neuf tailles.
  await fireEvent(getSlider(), 'layout', { nativeEvent: { layout: { width: 300 } } });
  await fireEvent(getSlider(), 'responderGrant', { nativeEvent: { pageX: 200, pageY: 500, locationX: 150 } });
  await fireEvent(getSlider(), 'responderRelease', { nativeEvent: { pageX: 200, pageY: 500 } });
  expect(loadSettings(preferences).prayerSize).toBe(PRAYER_SIZES[4]);
});

it('« Église » assombrit l’app ; relancée, elle s’ouvre encore ainsi ; le même bouton rend le thème d’avant', async () => {
  const user = userEvent.setup();
  const church = () => screen.getByRole('button', { name: 'Église, lumière très faible' });
  /** Mots du calendrier de l'accueil, écrits à l'encre du thème, et non sur la couleur du jour. */
  const month = () => screen.getByRole('header', { name: 'Décembre 2026' });
  createSettingsSession(preferences).update({ theme: 'dark' });
  await openApp();
  expect(church()).not.toBeSelected();
  expect(month()).toHaveStyle({ color: COLORS.dark.ink });
  await user.press(church());
  expect(church()).toBeSelected();
  expect(month()).toHaveStyle({ color: COLORS.church.ink });

  await cleanup();
  await openApp();
  expect(church()).toBeSelected();
  expect(month()).toHaveStyle({ color: COLORS.church.ink });
  await user.press(church());
  expect(church()).not.toBeSelected();
  expect(month()).toHaveStyle({ color: COLORS.dark.ink });
  expect(loadSettings(preferences).theme).toBe('dark');
});

it('« Église » n’allume aucune gravure', async () => {
  const user = userEvent.setup();
  const countPictures = () => screen.root!.queryAll(({ type }) => type === 'Image').length;
  await openApp();
  expect(countPictures()).toBeGreaterThan(0);
  await user.press(screen.getByRole('button', { name: 'Église, lumière très faible' }));
  expect(countPictures()).toBe(0);
});

it('les noms du canon se saisissent sous une ligne repliée, et se gardent sans leurs blancs', async () => {
  const user = userEvent.setup();
  await openApp('/reglages');
  await user.press(screen.getByRole('button', { name: /^Noms au canon\. Pape : Leone, évêque : N\./ }));
  await user.type(screen.getByLabelText('Évêque, accusatif'), ' Nomen ');
  await user.type(screen.getByLabelText('Évêque, ablatif'), 'Nomine');
  // Gardés après une pause, pas à chaque lettre.
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(loadSettings(preferences).bishopName).toEqual({ accusative: 'Nomen', ablative: 'Nomine' });
  expect(
    screen.getByRole('button', { name: /^Noms au canon\. Pape : Leone, évêque : Nomine/ }),
  ).toBeOnTheScreen();
});

it('le nom du pape effacé, c’est de nouveau le pape régnant', async () => {
  const user = userEvent.setup();
  await openApp('/reglages');
  await user.press(screen.getByRole('button', { name: /^Noms au canon/ }));
  await user.clear(screen.getByLabelText('Pape, accusatif'));
  await user.clear(screen.getByLabelText('Pape, ablatif'));
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(loadSettings(preferences).popeName).toEqual({ accusative: 'Leonem', ablative: 'Leone' });
  expect(screen.getByText('Au canon : « Leone », et « Léon » en français.')).toBeOnTheScreen();
});
