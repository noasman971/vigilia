// Chapelet, avec la vraie base : la série, le pas, la place gardée, la fin, et ce que dit le lecteur d'écran.
import { act, fireEvent, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { AccessibilityInfo, ScrollView, StyleSheet, Vibration } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const PHONE: WindowSize = { width: 390, height: 844, fontScale: 1 };
let mockWindow = PHONE;
const mockTurned = new Set<() => void>();
jest.mock('../src/layout/use-safe-window', () => {
  const { useSyncExternalStore } = jest.requireActual<typeof import('react')>('react');
  const listen = (turned: () => void) => {
    mockTurned.add(turned);
    return () => mockTurned.delete(turned);
  };
  return { useSafeWindow: () => useSyncExternalStore(listen, () => mockWindow) };
});
/** Tourne le téléphone, l'écran restant ouvert. */
async function turnTo(size: WindowSize) {
  mockWindow = size;
  await act(async () => mockTurned.forEach((turned) => turned()));
}
let mockIsMotionReduced = false;
jest.mock('../src/accessibility/use-reduced-motion-setting', () => ({
  useReducedMotionSetting: () => mockIsMotionReduced,
}));

const PLACE_KEY = 'rosary-place.v1';
const HINT = 'Touchez la page pour avancer.';
const LAST_STEP = 59;

const announceSpy = jest
  .spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
  .mockImplementation(() => undefined);

const vibrateSpy = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);

beforeEach(() => {
  takeReadyPhone();
  mockWindow = PHONE;
  mockIsMotionReduced = false;
  announceSpy.mockClear();
});

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
/** Page entière : pour le lecteur d'écran, un seul bouton, dont le nom dit le grain. */
const getPage = () => screen.getByRole('button', { name: /dizaine$/ });
const readPlace = () => JSON.parse(preferences.get(PLACE_KEY) ?? 'null');
const savePlace = (place: object) =>
  preferences.set(
    PLACE_KEY,
    JSON.stringify({ form: 'decades-only', series: 'joyful', step: 4, savedAt: Date.now() - 1000, ...place }),
  );

let clock = 0;
/** Pose le doigt sur la page, le déplace, le lève ; `after` : temps depuis le geste d'avant. */
async function touchPage(move = { x: 0, y: 0 }, after = 1000, getZone = getPage) {
  clock += after;
  await fireEvent(getZone(), 'responderGrant', { nativeEvent: { pageX: 200, pageY: 400, timestamp: clock } });
  const [pageX, pageY] = [200 + move.x, 400 + move.y];
  await fireEvent(getZone(), 'responderRelease', { nativeEvent: { pageX, pageY, timestamp: clock } });
}

const openAtStep = async (step: number) => {
  savePlace({ step });
  await openApp('/chapelet');
};

it('s’ouvre sur les trois séries, sans en proposer une, et dit ce qui manque', async () => {
  await openApp('/chapelet');
  for (const name of ['Mystères joyeux', 'Mystères douloureux', 'Mystères glorieux']) {
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  }
  expect(screen.getByText(/attendent une source relue/)).toBeOnTheScreen();
  expect(readPlace()).toBeNull();
  await press('Mystères douloureux');
  expect(getPage()).toHaveAccessibleName('Pater. Mystères douloureux, première dizaine');
  expect(screen.getByText('Première dizaine', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(readPlace()).toMatchObject({ series: 'sorrowful', step: 0 });
});

it('toute la page avance d’un grain, se dit une seule fois, et garde sa place', async () => {
  await openAtStep(4);
  expect(getPage()).toHaveAccessibleName('Ave, 4 sur 10, première dizaine');
  await touchPage();
  expect(getPage()).toHaveAccessibleName('Ave, 5 sur 10, première dizaine');
  expect(announceSpy.mock.calls.map(([sentence]) => sentence)).toEqual(['Ave, 5 sur 10, première dizaine']);
  expect(readPlace()).toMatchObject({ series: 'joyful', step: 5 });
  expect(screen.getByText(/^Ave,? María/, { includeHiddenElements: true })).toBeOnTheScreen();
});

it('« Précédent », glisser et le lecteur d’écran reculent ; deux touches trop proches n’en font qu’une', async () => {
  await openAtStep(4);
  await press('Précédent');
  expect(readPlace().step).toBe(3);
  await touchPage({ x: 90, y: 5 });
  expect(readPlace().step).toBe(2);
  await touchPage({ x: 0, y: 0 }, 100);
  expect(readPlace().step).toBe(2);
  await touchPage({ x: -90, y: 5 });
  expect(readPlace().step).toBe(3);
  await fireEvent(getPage(), 'accessibilityAction', { nativeEvent: { actionName: 'previous' } });
  expect(readPlace().step).toBe(2);
  await fireEvent(getPage(), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  expect(readPlace().step).toBe(3);
});

it('en avançant, le téléphone vibre selon la prière qui commence ; en reculant, jamais', async () => {
  await openAtStep(9);
  await press('Suivant');
  await act(async () => void jest.advanceTimersByTime(1000));
  await touchPage();
  await fireEvent(getPage(), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  // Dixième *Ave*, *Glória Patri*, puis le *Pater* de la dizaine suivante.
  expect(vibrateSpy.mock.calls).toEqual([[30], [220], [[0, 40, 90, 40]]]);
  vibrateSpy.mockClear();
  await touchPage({ x: 90, y: 5 });
  await act(async () => void jest.advanceTimersByTime(1000));
  await press('Précédent');
  expect(readPlace().step).toBe(10);
  expect(vibrateSpy).not.toHaveBeenCalled();
});

it('au dernier grain, rien ne bouge et rien ne vibre', async () => {
  await openAtStep(LAST_STEP);
  await touchPage();
  expect(vibrateSpy).not.toHaveBeenCalled();
});

it('la vibration se coupe depuis la feuille « Mystères »', async () => {
  await openAtStep(4);
  await press('Mystères et réglages du chapelet');
  const user = userEvent.setup();
  expect(screen.getByRole('switch', { name: 'Vibration à chaque grain' })).toBeChecked();
  await user.press(screen.getByRole('switch', { name: 'Vibration à chaque grain' }));
  await press('Fermer');
  await act(async () => void jest.advanceTimersByTime(1000));
  await touchPage();
  expect(readPlace().step).toBe(5);
  expect(vibrateSpy).not.toHaveBeenCalled();
});

it.each([
  ['Suivant', 1],
  ['Précédent', -1],
])('« %s » : deux appuis trop proches n’en font qu’un', async (name, direction) => {
  await openAtStep(4);
  const pressAfter = async (elapsed: number) => {
    await act(async () => void jest.advanceTimersByTime(elapsed));
    await fireEvent.press(screen.getByRole('button', { name }));
  };
  await pressAfter(0);
  await pressAfter(80);
  expect(readPlace().step).toBe(4 + direction);
  await pressAfter(400);
  expect(readPlace().step).toBe(4 + 2 * direction);
});

it('les actions du lecteur d’écran, elles, se suivent aussi vite qu’on veut', async () => {
  await openAtStep(4);
  for (const actionName of ['activate', 'activate']) {
    await fireEvent(getPage(), 'accessibilityAction', { nativeEvent: { actionName } });
  }
  expect(readPlace().step).toBe(6);
});

it('les marges, à côté du texte, avancent et reculent aussi', async () => {
  await openAtStep(4);
  const getMargins = () => screen.getByTestId('rosary-margins', { includeHiddenElements: true });
  await touchPage({ x: 0, y: 0 }, 1000, getMargins);
  expect(readPlace().step).toBe(5);
  await touchPage({ x: 90, y: 5 }, 1000, getMargins);
  expect(readPlace().step).toBe(4);
});

it('chaque grain ramène en haut du texte', async () => {
  await openAtStep(4);
  // Le simulacre de React Native : une seule fonction pour tous les défilements de l'app.
  const { scrollTo } = ScrollView.prototype as unknown as { readonly scrollTo: jest.Mock };
  scrollTo.mockClear();
  await touchPage();
  expect(scrollTo.mock.calls).toEqual([[{ y: 0, animated: false }]]);
});

it('à l’ouverture, le lecteur d’écran se pose sur la page', async () => {
  const focusSpy = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
  await openAtStep(4);
  const [[target, event] = [], ...others] = focusSpy.mock.calls;
  expect([event, others]).toEqual(['focus', []]);
  // Le simulacre de `View` : une référence donne accès à ses propriétés.
  expect(target).toHaveProperty('props.accessibilityLabel', 'Ave, 4 sur 10, première dizaine');
});

it('le lecteur d’écran peut demander le texte de la prière, sans avancer', async () => {
  await openAtStep(4);
  await fireEvent(getPage(), 'accessibilityAction', { nativeEvent: { actionName: 'read' } });
  expect(announceSpy.mock.calls).toEqual([
    [expect.stringMatching(/^Ave,? María.*Amen\.$/s), { queue: true }],
  ]);
  expect(readPlace().step).toBe(4);
});

it('l’aide disparaît après trois touches, et garde sa place : rien ne saute', async () => {
  await openAtStep(4);
  for (const opacity of [1, 1, 1, 0]) {
    expect(screen.getByText(HINT, { includeHiddenElements: true })).toHaveStyle({ opacity });
    await touchPage();
  }
});

it('au premier grain, « Précédent » est éteint', async () => {
  await openAtStep(0);
  expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();
});

it('au dernier grain, la page ne fait plus rien : seul « Terminer » ferme, et la place s’oublie', async () => {
  await openApp('/prieres');
  savePlace({ step: LAST_STEP - 1 });
  await press('Chapelet');
  await press('Suivant');
  announceSpy.mockClear();
  // Le même doigt, une fois de trop : « Terminer » vient d'arriver dessous.
  await fireEvent.press(screen.getByRole('button', { name: 'Terminer' }));
  expect(screen).toHavePathname('/chapelet');
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(screen.queryByRole('button', { name: 'Suivant' })).toBeNull();
  await touchPage();
  expect(screen).toHavePathname('/chapelet');
  expect(announceSpy).not.toHaveBeenCalled();
  expect(readPlace().step).toBe(LAST_STEP);
  // Rien ne compte ni ne félicite.
  expect(screen.queryByText(/bravo|félicit|terminé|jours/i, { includeHiddenElements: true })).toBeNull();
  await press('Terminer');
  expect(screen).toHavePathname('/prieres');
  expect(readPlace()).toBeNull();
});

it('rouvert avant trois heures, le chapelet reprend ; plus tard, il redemande la série', async () => {
  savePlace({ step: 30, savedAt: Date.now() - 2 * 3_600_000 });
  const { unmount } = await openApp('/chapelet');
  expect(getPage()).toHaveAccessibleName(/troisième dizaine$/);
  await unmount();
  savePlace({ step: 30, savedAt: Date.now() - 4 * 3_600_000 });
  await openApp('/chapelet');
  expect(screen.getByRole('header', { name: 'Chapelet' })).toBeOnTheScreen();
  expect(readPlace()).toBeNull();
});

it('« Reprendre » coupé : aucune place ne se garde', async () => {
  createSettingsSession(preferences).update({ resumeReading: false });
  await openApp('/chapelet');
  await press('Mystères glorieux');
  await touchPage();
  expect(getPage()).toHaveAccessibleName('Ave, 1 sur 10, première dizaine');
  expect(readPlace()).toBeNull();
});

it('la feuille « Mystères » change la série, masque le texte, et recommence après confirmation', async () => {
  await openAtStep(17);
  await press('Mystères et réglages du chapelet');
  await userEvent.setup().press(screen.getByRole('radio', { name: 'Mystères : Glorieux' }));
  expect(readPlace()).toMatchObject({ series: 'glorious', step: 17 });
  await userEvent.setup().press(screen.getByRole('switch', { name: /Texte de la prière/ }));
  expect(screen.queryByText(/^Ave,? María/, { includeHiddenElements: true })).toBeNull();
  await press('Recommencer');
  expect(readPlace().step).toBe(17);
  await press('Oui, reprendre au début');
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(readPlace()).toBeNull();
  expect(getPage()).toHaveAccessibleName('Pater. Mystères glorieux, première dizaine');
});

it.each<[string, WindowSize, boolean]>([
  ['debout', PHONE, false],
  ['couché', { width: 844, height: 390, fontScale: 1 }, false],
  ['à 200 %', { width: 360, height: 740, fontScale: 2 }, false],
  ['sur une tablette', { width: 820, height: 1180, fontScale: 1 }, false],
  ['sans mouvement', PHONE, true],
])('%s, la prière, le compte, les grains et les commandes sont là', async (_, size, isMotionReduced) => {
  mockWindow = size;
  mockIsMotionReduced = isMotionReduced;
  await openAtStep(4);
  await fireEvent(screen.getByTestId('rosary-zone'), 'layout', {
    nativeEvent: { layout: { width: size.width, height: size.height - 150 } },
  });
  await touchPage();
  await act(async () => void jest.advanceTimersByTime(2000));
  const hidden = { includeHiddenElements: true };
  expect(screen.getByText('5', hidden)).toBeOnTheScreen();
  expect(screen.getByText('sur 10', hidden)).toBeOnTheScreen();
  expect(screen.getByText(/^Ave,? María/, hidden)).toBeOnTheScreen();
  // Dix *Ave* de la dizaine et l'anneau de la lampe : aucun disque de fond ne coupe la lueur.
  const zone = screen.getByTestId('rosary-zone').toJSON();
  expect(JSON.stringify(zone).match(/"RNSVGCircle"/g)).toHaveLength(11);
  for (const name of ['Retour', 'Précédent', 'Mystères et réglages du chapelet', 'Suivant']) {
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  }
  expect(screen.getByRole('button', { name: 'Aa, réglages de lecture' })).toBeOnTheScreen();
});

it('couché, le texte masqué : la prière et le compte tiennent sur une ligne', async () => {
  createSettingsSession(preferences).update({ showRosaryText: false });
  await openAtStep(4);
  const readDirection = () =>
    StyleSheet.flatten(screen.getByText('4', { includeHiddenElements: true }).parent!.props.style)
      .flexDirection;
  expect(readDirection()).toBe('column');
  await turnTo({ width: 844, height: 390, fontScale: 1 });
  expect(readDirection()).toBe('row');
});

it('à 200 %, tourner le téléphone refait la barre : « Précédent » ne garde pas le nom de « Mystères »', async () => {
  mockWindow = { width: 411, height: 860, fontScale: 2 };
  await openAtStep(4);
  // Debout, « Mystères » ouvre la première rangée ; couché, c'est « Précédent ».
  const mysteries = screen.getByRole('button', { name: 'Mystères et réglages du chapelet' });
  await turnTo({ width: 860, height: 411, fontScale: 2 });
  expect(mysteries).not.toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Précédent' })).toBeOnTheScreen();
});

it('le tour suit la place mesurée à l’écran, pas la largeur annoncée', async () => {
  // Une largeur annoncée trop petite (encoche ôtée deux fois) laissait un vide à droite du cadre.
  mockWindow = { width: 815, height: 411, fontScale: 1 };
  await openAtStep(4);
  await fireEvent(screen.getByTestId('rosary-zone'), 'layout', {
    nativeEvent: { layout: { width: 869, height: 231 } },
  });
  const [ring] = screen
    .getByTestId('rosary-zone')
    .queryAll(({ type }) => type === 'RNSVGSvgViewAndroid' || type === 'RNSVGSvgView');
  expect(ring).toHaveStyle({ width: 869, height: 231 });
});
