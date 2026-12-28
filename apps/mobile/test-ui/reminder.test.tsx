// Rappel de confession : discret au départ, précis au choix, et le téléphone qui refuse.
import { act, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { AppState } from 'react-native';
import type { ChurchDirectory } from '../src/churches/church-directory';
import type { Place } from '../src/churches/church-types';
import { DISCREET_TITLE, NAMED_TITLE } from '../src/screens/confession/reminder-words';
import { BLOCKED_REMINDER } from '../src/screens/confession/use-reminder-words';
import { say } from '../src/ui/brief-notice';
import { EVERY_EVENING, goNorth, openChurches, PLACE } from '../test/churches/directory-fixtures';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { listPosted, notificationPort, phoneAnswers } from './support/companion-ports';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

/** Églises et lieu, donnés par le test : le vrai annuaire s'essaie dans `test/churches`. */
const mockChurches = {
  directory: null as ChurchDirectory | null,
  place: null as Place | null,
};
jest.mock('../src/screens/churches/use-churches', () => ({
  ...jest.requireActual('../src/screens/churches/use-churches'),
  useChurchDirectory: () => mockChurches.directory,
  useChurchPlace: () => mockChurches.place,
}));

const choose = async (name: string) => {
  await userEvent.setup().press(screen.getByRole('radio', { name }));
  await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
};

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});
beforeEach(async () => {
  takeReadyPhone();
  say('');
  phoneAnswers.isAllowed = true;
  Object.assign(mockChurches, { directory: null, place: null });
  for (const { id } of listPosted()) await notificationPort.cancel(id);
});
afterEach(() => jest.restoreAllMocks());

const returnToApp = (listen: jest.SpyInstance) =>
  act(async () => {
    for (const [, tell] of listen.mock.calls) tell('active');
    await jest.advanceTimersByTimeAsync(100);
  });

it('discret tant que la personne n’a pas choisi : ni confession, ni église', async () => {
  await openApp('/rappel');
  await choose('Rappel de confession : Activé');
  expect(screen.getByRole('radio', { name: 'Sur l’écran verrouillé : Discret' })).toBeChecked();
  expect(screen.getByText(DISCREET_TITLE)).toBeOnTheScreen();
  expect(listPosted()).toHaveLength(26);
  expect(new Set(listPosted().map(({ title, body }) => title + body))).toEqual(new Set([DISCREET_TITLE]));
  await choose('Sur l’écran verrouillé : Précis');
  expect(screen.getByText(NAMED_TITLE)).toBeOnTheScreen();
  expect(new Set(listPosted().map(({ title }) => title))).toEqual(new Set([NAMED_TITLE]));
  await choose('Sur l’écran verrouillé : Discret');
  expect(new Set(listPosted().map(({ title }) => title))).toEqual(new Set([DISCREET_TITLE]));
  await choose('Rappel de confession : Arrêté');
});

it('précis : sans lieu choisi, aucune église, et de quoi choisir un lieu ; avec un lieu, la plus proche', async () => {
  mockChurches.directory = openChurches({ ember: [{ lat: goNorth(1.2), rules: [EVERY_EVENING] }] });
  await openApp('/rappel');
  await choose('Rappel de confession : Activé');
  const link = { name: 'Choisir un lieu pour nommer l’église' };
  expect(screen.queryByRole('button', link)).toBeNull();
  await choose('Sur l’écran verrouillé : Précis');
  expect(screen.getByRole('button', link)).toBeOnTheScreen();
  expect(screen.queryByText(/Église inventée/)).toBeNull();
  expect(listPosted().every(({ body }) => body === '')).toBe(true);
  mockChurches.place = PLACE;
  await choose('Rythme : Chaque semaine');
  expect(screen.queryByRole('button', link)).toBeNull();
  expect(screen.getByText(/^Église inventée, à 1,2 km\. /)).toBeOnTheScreen();
  expect(listPosted().every(({ body }) => body.startsWith('Église inventée'))).toBe(true);
});

it('autorisation retirée depuis : la ligne « Rappel » ne promet plus de prochain rappel', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  await openApp('/rappel');
  await choose('Rappel de confession : Activé');
  await act(async () => router.navigate('/confession'));
  expect(screen.getByText(/^Chaque mois\. Prochain : /)).toBeOnTheScreen();
  phoneAnswers.isAllowed = false;
  await returnToApp(listen);
  expect(screen.getByText(BLOCKED_REMINDER)).toBeOnTheScreen();
  expect(screen.queryByText(/Prochain :/)).toBeNull();
});

it('éteint, mais le téléphone refuse de l’ôter : l’app réessaie à son retour', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  await openApp('/rappel');
  await choose('Rappel de confession : Activé');
  const cancel = jest.spyOn(notificationPort, 'cancel').mockRejectedValue(new Error('panne'));
  await choose('Rappel de confession : Arrêté');
  expect(listPosted()).not.toEqual([]);
  expect(warn).toHaveBeenCalled();
  cancel.mockRestore();
  await returnToApp(listen);
  expect(listPosted()).toEqual([]);
});

it('le téléphone refuse de poser : l’app réessaie à son retour', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const post = jest.spyOn(notificationPort, 'post').mockRejectedValue(new Error('panne'));
  await openApp('/rappel');
  await choose('Rappel de confession : Activé');
  expect(listPosted()).toEqual([]);
  post.mockRestore();
  await returnToApp(listen);
  expect(listPosted()).toHaveLength(26);
  await choose('Rappel de confession : Arrêté');
});

it('le choix ne peut pas se garder : l’écran le dit', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  await openApp('/rappel');
  jest.spyOn(preferences, 'set').mockImplementation(() => {
    throw new Error('disque plein');
  });
  await choose('Rappel de confession : Activé');
  expect(screen.getByText(/^Votre téléphone n’a pas pu garder ce choix/)).toBeOnTheScreen();
});
