// Écran de 411 dp, texte du téléphone à 100 % puis à 200 % : aucun choix ne sort de l'écran, et la gravure d'un bandeau
// passe au-dessus de ses mots. Jest ne mesure rien : ce test lit les styles, l'émulateur juge le reste.
import { screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

let mockPhone: WindowSize = { width: 411, height: 914, fontScale: 1 };
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockPhone }));

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion', 'vulgate', 'tours'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});
beforeEach(() => void takeReadyPhone());

const readStyle = ({ props }: { readonly props: { readonly style?: unknown } }) =>
  StyleSheet.flatten(props.style as never) as Record<string, unknown>;
const readBand = (name: RegExp) => readStyle(screen.getByRole('button', { name }));
const readChoice = (name: string) => readStyle(screen.getByRole('radio', { name }));

it.each([
  { fontScale: 1, direction: 'row' },
  { fontScale: 2, direction: 'column' },
])('texte à $fontScale : les bandeaux de « Moi »', async ({ fontScale, direction }) => {
  mockPhone = { ...mockPhone, fontScale };
  await openApp('/moi');
  expect(readBand(/^Confier une intention/).flexDirection).toBe(direction);
  expect(readBand(/^Mon cahier/).flexDirection).toBe(direction);
});

it.each([
  { fontScale: 1, maxWidth: undefined },
  { fontScale: 2, maxWidth: '100%' },
])('texte à $fontScale : le choix de la langue', async ({ fontScale, maxWidth }) => {
  mockPhone = { ...mockPhone, fontScale };
  await openApp('/evangile?date=2026-12-27');
  expect(readChoice('Langue : Français').maxWidth).toBe(maxWidth);
});
