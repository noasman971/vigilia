// Un chapitre de livre à voix haute : les commandes, la phrase marquée, le chapitre suivant, ce qui arrête la voix. Le livre
// est inventé, et la voix est celle d'un téléphone simulé.
import { act, cleanup, fireEvent, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { AccessibilityInfo, AppState, ScrollView, StyleSheet } from 'react-native';
import { SCREEN_READER_DELAY } from '../src/listening/player';
import { listeningPlayer } from '../src/listening/device-player';
import { loadSettings } from '../src/preferences/stored-settings';
import { COLORS } from '../src/theme/tokens';
import { readBookDocument } from '../test/books/fantasy-book';
import { finishSentence, FRENCH_VOICE, listSaid, phoneVoice, takeSilentPhone } from './support/fake-speech';
import { deliverBooks } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const mockActivate = jest.fn();
const mockDeactivate = jest.fn();
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: async (tag: string) => void mockActivate(tag),
  deactivateKeepAwake: async (tag: string) => void mockDeactivate(tag),
}));

deliverBooks({
  ...{ bibles: [], books: [], readChapter: () => [], readDocument: readBookDocument, rosary: null },
  ...{ rows: { all: () => [] }, close: () => undefined },
});

beforeEach(() => {
  listeningPlayer.stop();
  takeReadyPhone();
  takeSilentPhone();
  mockActivate.mockClear();
  mockDeactivate.mockClear();
  // Un faux ne reprend pas de lui-même sa réponse d'avant.
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
});
afterEach(() => jest.restoreAllMocks());

const FIRST = '/livre/bateau/1.1';
const LAST = '/livre/bateau/2.1';
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const queryButton = (name: string | RegExp) => screen.queryByRole('button', { name });
const press = (name: string | RegExp) => userEvent.setup().press(button(name));
const finish = () => act(async () => finishSentence());
/** Mots posés sur le fond de la phrase lue. */
const listMarked = () =>
  screen
    .root!.queryAll(({ type }) => type === 'Text')
    .filter(({ props }) => {
      const { backgroundColor } = StyleSheet.flatten(props.style) ?? {};
      return Object.values(COLORS).some(({ selected }) => selected === backgroundColor);
    })
    .map((text) => text.children.join(''))
    .join('');

it('lit le chapitre phrase par phrase, sans ses numéros, et marque celle qu’il lit', async () => {
  await openApp(FIRST);
  expect(listMarked()).toBe('');
  await press('Écouter');
  expect(listSaid()).toEqual(['Le bateau est petit.']);
  expect(phoneVoice.said[0]).toMatchObject({ voice: FRENCH_VOICE.id, language: 'fr', rate: 1 });
  expect(listMarked()).toBe('Le bateau est petit.');
  await finish();
  expect(listSaid().at(-1)).toBe('La mer est grande.');
  expect(listMarked()).toBe('La mer est grande.');
});

it('pause, reprise, phrase d’avant et d’après, arrêt', async () => {
  await openApp(FIRST);
  await press('Écouter');
  await press('Pause');
  expect(phoneVoice.orders.at(-1)).toBe('pause');
  await press('Reprendre');
  expect(phoneVoice.orders.at(-1)).toBe('resume');
  await press('Phrase d’après');
  await press('Phrase d’avant');
  expect(listSaid()).toEqual(['Le bateau est petit.', 'La mer est grande.', 'Le bateau est petit.']);
  await press('Arrêter la lecture');
  expect(phoneVoice.orders.at(-1)).toBe('stop');
  expect(queryButton('Pause')).toBeNull();
  expect(listMarked()).toBe('');
});

it('à la fin du chapitre, le suivant s’ouvre et se lit ; après le dernier, la voix se tait', async () => {
  await openApp(FIRST);
  await press('Écouter');
  await finish();
  await finish();
  await finish();
  expect(screen).toHavePathname('/livre/bateau/1.2');
  expect(listSaid().at(-1)).toBe('Voix du marin.');
  expect(listMarked()).toBe('Voix du marin.');
  expect(button('Pause')).toBeOnTheScreen();
  await cleanup();
  await openApp(LAST);
  await press('Écouter');
  await finish();
  expect(screen).toHavePathname(LAST);
  expect(queryButton('Pause')).toBeNull();
});

it('un réglage arrête la voix à la fin du chapitre ; la vitesse se règle et se garde', async () => {
  await openApp(FIRST);
  await press('Écouter');
  await press('Vitesse : 1. Réglages de l’écoute');
  await press('Plus vite');
  expect(phoneVoice.said.at(-1)).toMatchObject({ text: 'Le bateau est petit.', rate: 1.1 });
  await userEvent.setup().press(screen.getByRole('switch', { name: 'S’arrêter à la fin du chapitre' }));
  expect(loadSettings(preferences)).toMatchObject({ listeningRate: 1.1, stopsAtChapterEnd: true });
  await finish();
  await finish();
  await finish();
  expect(screen).toHavePathname(FIRST);
  expect(phoneVoice.current).toBeNull();
});

it('quitter la page arrête la voix ; l’écran reste allumé tant qu’elle lit', async () => {
  await openApp('/livre/bateau');
  await act(async () => router.navigate(FIRST));
  await press('Écouter');
  expect(mockActivate).toHaveBeenCalledWith('listening');
  await press('Pause');
  expect(mockDeactivate).toHaveBeenCalledWith('listening');
  await press('Reprendre');
  await act(async () => router.back());
  expect(phoneVoice.orders.at(-1)).toBe('stop');
  expect(listeningPlayer.getState().status).toBe('idle');
});

it('un appel ou l’écran verrouillé met en pause ; la phrase se redit ensuite', async () => {
  const listeners = jest.spyOn(AppState, 'addEventListener');
  await openApp(FIRST);
  await press('Écouter');
  await finish();
  await act(async () => {
    for (const [event, listener] of listeners.mock.calls) if (event === 'change') listener('inactive');
  });
  expect(phoneVoice.orders.at(-1)).toBe('stop');
  await press('Reprendre');
  expect(listSaid().slice(-2)).toEqual(['La mer est grande.', 'La mer est grande.']);
});

it('sans voix française, dit comment en installer une ; revenu avec elle, lit', async () => {
  phoneVoice.voices = [{ ...FRENCH_VOICE, language: 'en-US' }];
  await openApp(FIRST);
  await press('Écouter');
  expect(screen.getByText('Ce téléphone n’a pas de voix française installée.')).toBeOnTheScreen();
  expect(listSaid()).toEqual([]);
  await press('Fermer');
  phoneVoice.voices = [FRENCH_VOICE];
  await press('Écouter');
  expect(listSaid()).toHaveLength(1);
});

it('part de la ligne en haut de l’écran, et y revient à la demande', async () => {
  await openApp(FIRST);
  await fireEvent(screen.getByTestId('book-lines'), 'layout', {
    nativeEvent: { layout: { y: 0, height: 300 } },
  });
  for (const index of [0, 1, 2]) {
    const layout = { y: index * 100, height: 100 };
    await fireEvent(screen.getByTestId(`book-line-${index}`), 'layout', { nativeEvent: { layout } });
  }
  const scrollTo = (y: number) =>
    fireEvent(screen.getByTestId('book-page'), 'scroll', { nativeEvent: { contentOffset: { x: 0, y } } });
  await scrollTo(110);
  await press('Écouter');
  await scrollTo(210);
  await press('Écouter à partir d’ici');
  expect(listSaid()).toEqual(['La mer est grande.', 'Il avance.']);
});

it('une phrase choisie prend la place des commandes, sans couper la voix', async () => {
  await openApp(FIRST);
  await press('Écouter');
  await userEvent.setup().press(screen.getByText('La mer'));
  expect(queryButton('Pause')).toBeNull();
  expect(phoneVoice.orders.at(-1)).not.toBe('pause');
  await press('Ne plus choisir');
  expect(button('Pause')).toBeOnTheScreen();
});

it('avec un lecteur d’écran, la voix attend, et rien n’est annoncé pendant qu’elle lit', async () => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
  await openApp(FIRST);
  await press('Écouter');
  await act(async () => void jest.advanceTimersByTime(SCREEN_READER_DELAY));
  expect(listSaid().at(-1)).toBe('Le bateau est petit.');
  await finish();
  await finish();
  await finish();
  expect(screen).toHavePathname('/livre/bateau/1.2');
  expect(announce).not.toHaveBeenCalled();
});

it('la page suit la voix, jusqu’à ce qu’un doigt la fasse défiler ; une commande la ramène', async () => {
  const page = ScrollView.prototype as unknown as Readonly<Record<'scrollTo' | 'measureInWindow', jest.Mock>>;
  await openApp(FIRST);
  // Le premier mesuré est l'alinéa, tout en bas de l'écran ; le second, la page.
  let isPage = true;
  page.measureInWindow.mockImplementation((tell: (...measure: number[]) => void) => {
    isPage = !isPage;
    if (isPage) tell(0, 100, 390, 600);
    else tell(0, 650, 390, 50);
  });
  page.scrollTo.mockClear();
  await press('Écouter');
  expect(page.scrollTo.mock.calls).toEqual([[{ y: expect.closeTo(424.5, 1) as number, animated: true }]]);
  await fireEvent(screen.getByTestId('book-page'), 'scrollBeginDrag', { nativeEvent: {} });
  page.scrollTo.mockClear();
  isPage = true;
  await finish();
  expect(listMarked()).toBe('La mer est grande.');
  expect(page.scrollTo).not.toHaveBeenCalled();
  isPage = true;
  await press('Phrase d’après');
  expect(page.scrollTo).toHaveBeenCalledTimes(1);
  page.measureInWindow.mockReset();
});
