// Ce que VoiceOver lit sur iPhone. React Native y écrit en anglais, sans traduction, « radio button », « checkbox »,
// « checked », « unchecked », « expanded » et « busy » (RCTViewComponentView.mm) : aucun écran ne doit les demander.
import { act } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { Platform } from 'react-native';
import { openApp, takePhone, takeReadyPhone } from './support/phone';

beforeEach(() => {
  takeReadyPhone();
  jest.replaceProperty(Platform, 'OS', 'ios');
});
afterEach(() => jest.restoreAllMocks());

type Node = { readonly props: Record<string, unknown>; readonly children: readonly (Node | string)[] | null };

/** Rôles et états que React Native dit en anglais sur iPhone. */
function listEnglishWords(node: Node | string): string[] {
  if (typeof node === 'string') return [];
  const { accessibilityRole: role, accessibilityState } = node.props;
  const state = (accessibilityState ?? {}) as Record<string, unknown>;
  const name = String(node.props['accessibilityLabel'] ?? '');
  return [
    ...(role === 'radio' || role === 'checkbox' ? [`${role} : ${name}`] : []),
    ...(typeof state['checked'] === 'boolean' && role !== 'switch' ? [`checked : ${name}`] : []),
    ...(state['expanded'] === true || state['busy'] === true ? [`expanded, busy : ${name}`] : []),
    ...(node.children ?? []).flatMap(listEnglishWords),
  ];
}

const readScreen = () => [screen.toJSON()].flat().filter((node) => node !== null) as unknown as Node[];

it.each([
  '/',
  '/reglages',
  '/messe',
  '/calendrier',
  '/chapelet',
  '/examen',
  '/eglises',
  '/rappel',
  '/cahier',
])('aucun mot anglais sur %s', async (address) => {
  await openApp(address);
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(readScreen().flatMap(listEnglishWords)).toEqual([]);
});

it('aucun mot anglais pendant l’installation des textes', async () => {
  const phone = takePhone();
  phone.ports.embedded.fetch = () => new Promise(() => {});
  await openApp();
  await act(async () => void jest.advanceTimersByTime(100));
  expect(screen.getByRole('progressbar', { name: 'Installation des textes' })).toBeOnTheScreen();
  expect(readScreen().flatMap(listEnglishWords)).toEqual([]);
});

it('un choix se dit sélectionné, un onglet est une touche', async () => {
  await openApp('/reglages');
  expect(screen.getByRole('button', { name: 'Interligne : Normal', selected: true })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Interligne : Large', selected: false })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Messe' })).toBeOnTheScreen();
});
