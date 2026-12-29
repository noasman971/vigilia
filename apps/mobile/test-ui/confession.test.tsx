// Examen, liste, cahier et date de confession : ce qui se coche, se compte, se retire et s'efface. Textes inventés.
import { userEvent } from '@testing-library/react-native';
import { router, type Href } from 'expo-router';
import { act, screen, within } from 'expo-router/testing-library';
import { AppState, Keyboard, StyleSheet } from 'react-native';
import { MAX_NOTES } from '../src/companion/diary';
import { changeDiary } from '../src/companion/use-diary';
import { say } from '../src/ui/brief-notice';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { diaryVault } from './support/fake-diary-vault';
import { deliverLibrary } from './support/library';
import { backupPort, openApp, takeReadyPhone } from './support/phone';

const press = async (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const goTo = (page: Href) => act(async () => router.navigate(page));
const readKept = () => JSON.parse(diaryVault.kept ?? '{}');

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});
beforeEach(() => {
  takeReadyPhone();
  say('');
});
afterEach(() => jest.restoreAllMocks());

it('de l’examen à la fin de la confession : cocher, compter, relire, effacer', async () => {
  await openApp('/examen');
  await press(/^Point inventé/);
  await userEvent.setup().press(screen.getByRole('checkbox', { name: /^Ai-je fait ceci/ }));
  await press('Une fois de plus : J’ai fait ceci');
  expect(screen.getByText('2 fois')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Une fois de moins : J’ai fait ceci' })).toBeEnabled();
  await press('Ajouter une autre faute');
  await userEvent.setup().type(screen.getByLabelText('Avec vos mots'), 'Une autre, inventée.');
  await press('Ajouter à ma liste');
  await press('Voir ma liste (2)');
  expect(screen.getByText('À dire en premier')).toBeOnTheScreen();
  expect(screen.getByText('J’ai fait ceci')).toBeOnTheScreen();
  expect(screen.getByText('Une autre, inventée.')).toBeOnTheScreen();
  expect(readKept().faults).toMatchObject({ 'c1.0': { count: 2, question: 'Ai-je fait ceci ?' } });
  await press('Je me suis confessé');
  // Rien ne part avant le second accord.
  expect(Object.keys(readKept().faults)).toHaveLength(2);
  await press('Effacer');
  expect(readKept()).toMatchObject({ faults: {}, lastConfession: '2026-12-23' });
  expect(diaryVault.kept).not.toContain('Une autre, inventée.');
});

it('décocher une question, ou la retirer de la liste, l’ôte du coffre', async () => {
  await openApp('/examen');
  await press(/^Point inventé/);
  const box = screen.getByRole('checkbox', { name: /^Ai-je fait ceci/ });
  await userEvent.setup().press(box);
  await userEvent.setup().press(screen.getByRole('checkbox', { name: /^Ai-je fait ceci/ }));
  expect(readKept().faults).toEqual({});
  await userEvent.setup().press(screen.getByRole('checkbox', { name: /^Ai-je fait ceci/ }));
  await press('Voir ma liste (1)');
  await press('Retirer : J’ai fait ceci');
  expect(readKept().faults).toEqual({});
  expect(screen.getByText(/^Votre liste est vide/)).toBeOnTheScreen();
});

it('un point coché que l’examen n’a plus se voit encore, et se retire', async () => {
  await openApp('/examen/liste');
  await act(async () => changeDiary((diary) => ({ ...diary, faults: { 'c99.7': { count: 1 } } })));
  expect(screen.getByText('Un point coché que l’examen n’a plus')).toBeOnTheScreen();
  await press('Retirer : Un point coché que l’examen n’a plus');
  expect(readKept().faults).toEqual({});
});

it('l’examen a changé : la nouvelle question ne se dit pas cochée, et l’ancienne garde ses mots', async () => {
  const former = { count: 1, question: 'Ai-je fait autre chose ?' };
  await act(async () => void changeDiary((diary) => ({ ...diary, faults: { 'c1.0': former } })));
  await openApp('/examen');
  await press(/^Point inventé/);
  const box = () => screen.getByRole('checkbox', { name: /^Ai-je fait ceci/ });
  expect(box()).not.toBeChecked();
  await userEvent.setup().press(box());
  expect(box()).toBeChecked();
  await press('Voir ma liste (2)');
  expect(screen.getByText('J’ai fait ceci')).toBeOnTheScreen();
  await press('Retirer : J’ai fait ceci');
  expect(screen.getByText('J’ai fait autre chose')).toBeOnTheScreen();
  expect(readKept().faults).toEqual({ 'c1.0': former });
});

it('supprimer une note demande un second accord', async () => {
  const note = {
    id: 'n1',
    kind: 'Note',
    date: '1er mai',
    text: 'Une phrase neutre.',
    isDone: false,
  } as const;
  await act(async () => void changeDiary((diary) => ({ ...diary, notebook: [note] })));
  await openApp('/cahier');
  await press('Supprimer la note : Une phrase neutre.');
  const sheet = within(screen.getByTestId('bottom-sheet'));
  expect(sheet.getByText('Une phrase neutre.')).toBeOnTheScreen();
  await press('Annuler');
  expect(readKept().notebook).toEqual([note]);
  await press('Supprimer la note : Une phrase neutre.');
  await press('Supprimer');
  expect(readKept().notebook).toEqual([]);
});

it('ce qu’on écrit là n’apprend rien au clavier : ni correction, ni vérification, ni suggestion', async () => {
  const quiet = { autoCorrect: false, spellCheck: false };
  await openApp('/cahier');
  expect(screen.getByLabelText('Une résolution précise et réalisable').props).toMatchObject(quiet);
  await goTo('/examen');
  await press('Ajouter une autre faute');
  expect(screen.getByLabelText('Avec vos mots').props).toMatchObject(quiet);
});

it('la feuille d’une faute prend toute la hauteur, et défile au-dessus du clavier', async () => {
  const listen = jest.spyOn(Keyboard, 'addListener');
  await openApp('/examen');
  await press('Ajouter une autre faute');
  const { top, maxHeight } = StyleSheet.flatten(screen.getByTestId('bottom-sheet').props.style);
  expect([top, maxHeight]).toEqual([expect.any(Number), undefined]);
  const readRoom = () =>
    StyleSheet.flatten(screen.getByTestId('sheet-scroll').props.contentContainerStyle).paddingBottom;
  const before = readRoom();
  const tell = (name: string, height: number) =>
    act(async () => {
      for (const [event, hear] of listen.mock.calls)
        if (event === name) hear({ endCoordinates: { height } } as never);
    });
  await tell('keyboardDidShow', 300);
  expect(readRoom()).toBe(before + 300);
  await tell('keyboardDidHide', 0);
  expect(readRoom()).toBe(before);
});

describe('la copie en clair d’une sauvegarde partagée', () => {
  const copy = { name: 's.json', text: 'texte en clair' };

  it('s’ôte quand la confession est finie', async () => {
    await act(async () => void changeDiary((diary) => ({ ...diary, faults: { 'c1.0': { count: 1 } } })));
    await openApp('/examen/liste');
    backupPort.copy = copy;
    await press('Je me suis confessé');
    await press('Annuler');
    expect(backupPort.copy).toBe(copy);
    await press('Je me suis confessé');
    await press('Effacer');
    expect(backupPort.copy).toBeNull();
  });

  it('s’ôte au retour dans l’app ; une panne se note, sans rien arrêter', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const listen = jest.spyOn(AppState, 'addEventListener');
    await openApp('/');
    const tell = (state: 'active' | 'background') =>
      act(async () => {
        for (const [, hear] of listen.mock.calls) hear(state);
      });
    backupPort.copy = copy;
    await tell('background');
    expect(backupPort.copy).toBe(copy);
    backupPort.failure = new Error('dossier occupé');
    await tell('active');
    expect(warn).toHaveBeenCalledWith(expect.any(String), backupPort.failure);
    backupPort.failure = null;
    await tell('active');
    expect(backupPort.copy).toBeNull();
  });
});

it('à 500 notes, le cahier le dit et n’écrit plus : la plus ancienne ne se perd pas', async () => {
  const notebook = Array.from({ length: MAX_NOTES }, (_, index) => ({
    ...{ id: `n${index}`, kind: 'Note', date: '1er mai', text: `Note ${index}`, isDone: false },
  }));
  await openApp('/cahier');
  await userEvent.setup().type(screen.getByLabelText('Une résolution précise et réalisable'), 'Une de plus.');
  expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
  await act(async () => changeDiary((diary) => ({ ...diary, notebook: notebook as typeof diary.notebook })));
  expect(screen.getByText(/^Votre cahier est plein/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  expect(screen.getByLabelText('Une résolution précise et réalisable')).toHaveDisplayValue('Une de plus.');
  expect(readKept().notebook).toHaveLength(MAX_NOTES);
});

it('la date de confession ne va pas au-delà d’aujourd’hui : pas de bouton caché pour le mois suivant', async () => {
  await openApp('/confession');
  await press('Ma dernière confession : choisir une date');
  expect(screen.queryByRole('button', { name: 'Mois suivant', includeHiddenElements: true })).toBeNull();
  await press('Mois précédent');
  await press('Mois suivant');
  await press('Mardi 22 décembre 2026');
  expect(readKept().lastConfession).toBe('2026-12-22');
  await press('Ma dernière confession : Mardi 22 décembre 2026');
  await press('Effacer la date');
  expect(readKept().lastConfession).toBe('');
});
