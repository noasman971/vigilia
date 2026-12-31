// L'évangile du jour, avec une bibliothèque : la fête, l'annonce, la lettrine, le choix de la langue, la Bible nommée. Le
// latin est celui de la vraie base ; les Bibles et les documents sont inventés, le dépôt est public.
import { act, userEvent, within } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { AppState, StyleSheet } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { loadSettings } from '../src/preferences/stored-settings';
import { changeBibleNotes } from '../src/screens/bible/use-bible-notes';
import { COLORS } from '../src/theme/tokens';
import { FONT } from '../src/theme/typography';
import { createFantasyLibrary, writeVerse } from '../test/screens/bible/fantasy-bibles';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { finishSentence, listSaid, phoneVoice, takeSilentPhone } from './support/fake-speech';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

/** À 100 % : à la taille des autres tests, 200 %, une lettrine n'est qu'une initiale en gras. */
const mockPhone: WindowSize = { width: 390, height: 844, fontScale: 1 };
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockPhone }));

/** Comme la vraie bibliothèque, elle a l'évangile de la troisième messe de Noël. */
const CHRISTMAS = {
  ...{ book: 'jn', chapter: 1, verse: 1, reference: 'Saint Jean 1, 1-14' },
  french: 'Évangile inventé de la troisième messe.',
};
const DAYS = { ...(COMPANION_DOCUMENTS.days as object), gospels: { '2026-12-25': CHRISTMAS } };

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion', 'vulgate', 'tours'] }),
  readDocument: (name) => (name === 'days' ? DAYS : (COMPANION_DOCUMENTS[name] ?? null)),
});
beforeEach(() => void takeReadyPhone());

/** Le lecteur d'écran lit le bloc entier, par son étiquette : les textes dessinés lui sont cachés. */
const DRAWN = { includeHiddenElements: true };
/** Dimanche dans l'octave de Noël : Luc 2, 33-40. */
const SUNDAY = '/evangile?date=2026-12-27';
const ANNOUNCEMENT = /^Sequ[eé]ntia signe de croix sancti Evang[eé]lii/;
const choose = (name: string) => userEvent.setup().press(screen.getByRole('radio', { name }));
const listVerses = (bible: string, book: string, chapter: number, first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) =>
    writeVerse(bible, book, chapter, first + index),
  ).join(' ');
const FRENCH = listVerses('fillion', 'lc', 2, 33, 40);
const queryCapital = () =>
  screen
    .queryAllByText(/^\p{Lu}$/u, DRAWN)
    .filter(({ props }) => StyleSheet.flatten(props.style).fontFamily === FONT.capital);

it('en tête, la date et la fête ; puis l’annonce, la lettrine, et le français d’une Bible nommée', async () => {
  await openApp(SUNDAY);
  expect(screen.getByText('Dimanche 27 décembre 2026')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: /Nativitatis/ }).props.accessibilityLanguage).toBe('la');
  expect(screen.getByLabelText(ANNOUNCEMENT)).toBeOnTheScreen();
  expect(queryCapital()).toHaveLength(1);
  expect(screen.getByText('Saint Luc 2, 33-40 (Bible Fillion)')).toBeOnTheScreen();
  expect(screen.getByLabelText(FRENCH)).toBeOnTheScreen();
});

it('s’écoute en français, son annonce d’abord ; la phrase lue se marque ; le latin de la messe se tait', async () => {
  takeSilentPhone();
  await openApp(SUNDAY);
  await userEvent.setup().press(screen.getByRole('button', { name: 'Écouter' }));
  expect(phoneVoice.said[0]).toMatchObject({ text: writeVerse('fillion', 'lc', 2, 33), language: 'fr' });
  const listMarked = () =>
    screen
      .root!.queryAll(({ type }) => type === 'Text')
      .filter(({ props }) => StyleSheet.flatten(props.style)?.backgroundColor === COLORS.light.selected)
      .map((text) => text.children.join(''))
      .join('');
  expect(listMarked()).toBe(writeVerse('fillion', 'lc', 2, 33));
  await act(async () => finishSentence());
  expect(listSaid().at(-1)).toBe(writeVerse('fillion', 'lc', 2, 34));
  expect(listMarked()).toBe(writeVerse('fillion', 'lc', 2, 34));
  await choose('Langue : Français');
  // Seul, il s'ouvre par une lettrine, dessinée à part.
  await userEvent.setup().press(screen.getByRole('button', { name: 'Phrase d’avant' }));
  expect(listMarked()).toBe(writeVerse('fillion', 'lc', 2, 33).slice(1));
  await choose('Langue : Latin');
  expect(phoneVoice.current).toBeNull();
  expect(screen.queryByRole('button', { name: 'Écouter' })).toBeNull();
});

it('la langue se choisit, et le choix se garde', async () => {
  await openApp(SUNDAY);
  await choose('Langue : Latin');
  expect(screen.queryByLabelText(FRENCH)).toBeNull();
  expect(screen.queryByText(/Bible Fillion/)).toBeNull();
  expect(screen.getByText('Saint Luc 2, 33-40')).toBeOnTheScreen();
  expect(screen.getByLabelText(ANNOUNCEMENT)).toBeOnTheScreen();
  await choose('Langue : Français');
  expect(screen.getByLabelText(FRENCH)).toBeOnTheScreen();
  expect(screen.getByText('Saint Luc 2, 33-40 (Bible Fillion)')).toBeOnTheScreen();
  expect(screen.queryByLabelText(ANNOUNCEMENT)).toBeNull();
  // Seul, le français prend la grande lettrine.
  expect(queryCapital()).toHaveLength(1);
  expect(loadSettings(preferences).language).toBe('french');
});

it('la Bible choisie dans l’onglet Bible est celle de l’évangile', async () => {
  changeBibleNotes((notes) => ({ ...notes, bible: 'tours' }));
  await openApp(SUNDAY);
  expect(screen.getByText('Saint Luc 2, 33-40 (Bible de Tours)')).toBeOnTheScreen();
  expect(screen.getByLabelText(listVerses('tours', 'lc', 2, 33, 40))).toBeOnTheScreen();
});

it('à Noël, chaque messe a son évangile, le français avec le latin', async () => {
  await openApp('/evangile?date=2026-12-25');
  const masses = within(screen.getByLabelText('Messe du jour : Messe 1').parent!);
  expect(masses.getByRole('radio', { name: 'Messe du jour : Messe 1' })).toBeChecked();
  expect(screen.getByText('Saint Luc 2, 1-14 (Bible Fillion)')).toBeOnTheScreen();
  expect(screen.getByLabelText(listVerses('fillion', 'lc', 2, 1, 14))).toBeOnTheScreen();
  expect(screen.queryByText(/Saint Jean/)).toBeNull();
  await choose('Messe du jour : Messe 3');
  expect(screen.getByText('Saint Jean 1, 1-14 (Bible Fillion)')).toBeOnTheScreen();
  expect(screen.getByLabelText(listVerses('fillion', 'jn', 1, 1, 14))).toBeOnTheScreen();
  expect(screen.queryByText(/Saint Luc/)).toBeNull();
});

it('un passage que les Bibles n’ont pas reste en latin, sans choix de langue', async () => {
  // Mercredi 23 décembre 2026 : Luc 3, chapitre absent de ces Bibles.
  await openApp('/evangile');
  expect(screen.getByLabelText(ANNOUNCEMENT)).toBeOnTheScreen();
  expect(screen.queryByRole('radio', { name: /^Langue/ })).toBeNull();
  expect(screen.queryByText(/Bible Fillion/)).toBeNull();
});

it('ouvert sans date, il ne change pas à minuit sous les yeux ; au retour dans l’app, c’est celui du jour', async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 59));
  await openApp('/evangile');
  await act(async () => void jest.advanceTimersByTime(2 * 60_000));
  expect(new Date().getDate()).toBe(24);
  expect(screen.getByText('Mercredi 23 décembre 2026')).toBeOnTheScreen();
  await act(async () =>
    jest
      .mocked(AppState.addEventListener)
      .mock.calls.forEach(([event, answer]) => event === 'change' && answer('active')),
  );
  expect(screen.getByText('Jeudi 24 décembre 2026')).toBeOnTheScreen();
});

it('Vendredi saint : sans évangile à part, la fête et où le lire', async () => {
  await openApp('/evangile?date=2026-04-03');
  expect(screen.getByRole('header', { name: /Passione et Morte/ })).toBeOnTheScreen();
  expect(screen.getByText('L’évangile de ce jour se lit dans l’action liturgique.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Voir dans la Bible' })).toBeNull();
});
