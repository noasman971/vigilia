// Examen, cahier et date de confession, gardés par le coffre : les écrans ne changent pas, et une panne se dit.
import { userEvent } from '@testing-library/react-native';
import { router, type Href } from 'expo-router';
import { act, screen } from 'expo-router/testing-library';
import { Alert, AppState } from 'react-native';
import { DIARY_KEY, EMPTY_DIARY } from '../src/companion/diary';
import { openDiary, reloadDiary } from '../src/companion/use-diary';
import {
  CHANGE_WORDS,
  DIARY_WORDS,
  PROTECTION_WORDS,
  START_AGAIN_ANSWERS,
  TROUBLE_NOTICES,
} from '../src/screens/confession/diary-trouble-words';
import { say } from '../src/ui/brief-notice';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { diaryVault } from './support/fake-diary-vault';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const NOTE = { id: 'n1', kind: 'Note', date: '26 décembre', text: 'Une phrase neutre.', isDone: false };
const press = async (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const goTo = (page: Href) => act(async () => router.navigate(page));
const FIELD = 'Une résolution précise et réalisable';
/** Ce que le coffre garde, mais ne rend pas. */
const closeVault = (secrets: object, failure: object = { state: 'unavailable', code: 'KEY_UNREAD' }) => {
  const kept = JSON.stringify({ faults: {}, lastConfession: '', notebook: [], ...secrets });
  Object.assign(diaryVault, { kept, failure });
  reloadDiary();
};

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});

beforeEach(async () => {
  takeReadyPhone();
  say('');
});
afterEach(() => jest.restoreAllMocks());

it('une note écrite va au coffre, jamais en clair dans les préférences, et se relit', async () => {
  await openApp('/cahier');
  await userEvent.setup().type(screen.getByLabelText('Une résolution précise et réalisable'), NOTE.text);
  await press('Enregistrer');
  expect(await screen.findByText(NOTE.text)).toBeOnTheScreen();
  expect(diaryVault.kept).toContain(NOTE.text);
  expect(preferences.get(DIARY_KEY) ?? '').not.toContain(NOTE.text);
  await press(`Supprimer la note : ${NOTE.text}`);
  await press('Supprimer');
  expect(diaryVault.kept).not.toContain(NOTE.text);
});

it('le coffre refuse d’écrire : la note reste à l’écran, l’app le dit, et « Réessayer » la garde', async () => {
  await openApp('/cahier');
  diaryVault.writeFails = true;
  await userEvent.setup().type(screen.getByLabelText(FIELD), NOTE.text);
  await press('Enregistrer');
  expect(await screen.findByText(CHANGE_WORDS.notKept)).toBeOnTheScreen();
  expect(screen.getByText(TROUBLE_NOTICES.notKept.text)).toBeOnTheScreen();
  expect(screen.getByText(NOTE.text)).toBeOnTheScreen();
  await press(DIARY_WORDS.retry);
  expect(await screen.findByText(DIARY_WORDS.notRetried)).toBeOnTheScreen();
  expect(screen.getByText(TROUBLE_NOTICES.notKept.text)).toBeOnTheScreen();
  diaryVault.writeFails = false;
  await press(DIARY_WORDS.retry);
  expect(await screen.findByText(DIARY_WORDS.retried)).toBeOnTheScreen();
  expect(screen.queryByText(TROUBLE_NOTICES.notKept.text)).toBeNull();
  expect(diaryVault.kept).toContain(NOTE.text);
});

it('le coffre ne s’ouvre pas : le cahier le dit, ce qu’on écrit reste ; au retour de l’app, tout est là', async () => {
  closeVault({ notebook: [NOTE] });
  const listen = jest.spyOn(AppState, 'addEventListener');
  await openApp('/cahier');
  expect(await screen.findByText(TROUBLE_NOTICES.notOpened.text)).toBeOnTheScreen();
  expect(screen.queryByText(NOTE.text)).toBeNull();
  await userEvent.setup().type(screen.getByLabelText(FIELD), 'Écrit pendant la panne.');
  await press('Enregistrer');
  expect(await screen.findByText(CHANGE_WORDS.notOpened)).toBeOnTheScreen();
  expect(screen.getByText('Écrit pendant la panne.')).toBeOnTheScreen();
  expect(diaryVault.kept).not.toContain('Écrit pendant la panne.');
  diaryVault.failure = null;
  await act(async () => {
    for (const [, tell] of listen.mock.calls) tell('active');
  });
  expect(await screen.findByText(NOTE.text)).toBeOnTheScreen();
  expect(screen.getByText('Écrit pendant la panne.')).toBeOnTheScreen();
  expect(diaryVault.kept).toContain('Écrit pendant la panne.');
  expect(screen.queryByText(TROUBLE_NOTICES.notOpened.text)).toBeNull();
});

it('le coffre ne s’ouvre pas : une faute cochée reste cochée, et « Réessayer » la joint aux autres', async () => {
  closeVault({ faults: { 'x.1': { count: 3, text: 'Une autre, inventée.' } } });
  await openApp('/examen');
  await press(/^Point inventé/);
  const box = () => screen.getByRole('checkbox', { name: /^Ai-je fait ceci/ });
  await userEvent.setup().press(box());
  expect(box()).toBeChecked();
  await press('Voir ma liste (1)');
  expect(screen.getByRole('button', { name: 'Je me suis confessé' })).toBeDisabled();
  diaryVault.failure = null;
  await press(DIARY_WORDS.retry);
  expect(await screen.findByText('Une autre, inventée.')).toBeOnTheScreen();
  expect(screen.getByText('J’ai fait ceci')).toBeOnTheScreen();
  expect(screen.getByText('3 fois')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Je me suis confessé' })).toBeEnabled();
  expect(JSON.parse(diaryVault.kept ?? '{}').faults).toMatchObject({
    'x.1': { count: 3 },
    'c1.0': { count: 1 },
  });
});

it('la liste d’un coffre fermé ne se dit pas vide', async () => {
  closeVault({ faults: { 'x.1': { count: 1, text: 'Une autre, inventée.' } } });
  await openApp('/examen/liste');
  expect(await screen.findByText(TROUBLE_NOTICES.notOpened.text)).toBeOnTheScreen();
  expect(screen.queryByText(/^Votre liste est vide/)).toBeNull();
});

it('le guide de la confession dit lui aussi un coffre fermé : sans quoi ses fautes manqueraient sans un mot', async () => {
  closeVault({ faults: { 'x.1': { count: 1, text: 'Une autre, inventée.' } } });
  await openApp('/examen/guide');
  expect(await screen.findByText(TROUBLE_NOTICES.notOpened.text)).toBeOnTheScreen();
  diaryVault.failure = null;
  await press(DIARY_WORDS.retry);
  expect(screen.queryByText(TROUBLE_NOTICES.notOpened.text)).toBeNull();
});

it('téléphone sans vraie clé : l’examen le dit une fois par lancement ; une vraie clé ne dit rien', async () => {
  await openApp('/examen');
  expect(screen.queryByText(PROTECTION_WORDS.missing ?? '')).toBeNull();
  diaryVault.protection = 'missing';
  await goTo('/confession');
  expect(screen.queryByText(PROTECTION_WORDS.missing ?? '')).toBeNull();
  await goTo('/examen');
  expect(await screen.findByText(PROTECTION_WORDS.missing ?? '')).toBeOnTheScreen();
  say('');
  await goTo('/cahier');
  expect(screen.queryByText(PROTECTION_WORDS.missing ?? '')).toBeNull();
});

it('écrit par une version plus récente : il faut mettre l’app à jour, réessayer ne servirait à rien', async () => {
  closeVault({}, { state: 'unavailable', code: 'NEWER_FORMAT' });
  await openApp('/confession');
  expect(await screen.findByText(TROUBLE_NOTICES.newer.text)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: DIARY_WORDS.retry })).toBeNull();
  expect(screen.queryByRole('button', { name: DIARY_WORDS.startAgain })).toBeNull();
});

it('clé perdue : rien ne s’efface sans un second accord ; l’app dit un échec, puis rend un cahier qui s’écrit', async () => {
  closeVault({}, { state: 'keyLost', code: 'KEY_ABSENT' });
  const { kept } = diaryVault;
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await openApp('/cahier');
  expect(await screen.findByText(TROUBLE_NOTICES.unreadable.text)).toBeOnTheScreen();
  expect(alert).not.toHaveBeenCalled();
  const agree = async () => {
    await press(DIARY_WORDS.startAgain);
    const [title, , buttons] = alert.mock.calls.at(-1) ?? [];
    expect(title).toBe(DIARY_WORDS.askStartAgain);
    expect(diaryVault.kept).toBe(kept);
    await act(async () => buttons?.find(({ text }) => text === DIARY_WORDS.startAgain)?.onPress?.());
  };
  diaryVault.erasure = 'unchanged';
  await agree();
  expect(screen.getByText(START_AGAIN_ANSWERS.unchanged)).toBeOnTheScreen();
  diaryVault.erasure = 'erased';
  await agree();
  expect(diaryVault.kept).toBeNull();
  expect(screen.getByText(START_AGAIN_ANSWERS.erased)).toBeOnTheScreen();
  expect(screen.queryByText(TROUBLE_NOTICES.unreadable.text)).toBeNull();
  await act(async () => openDiary());
  await userEvent.setup().type(screen.getByLabelText(FIELD), NOTE.text);
  await press('Enregistrer');
  expect(diaryVault.kept).toContain(NOTE.text);
});

it('clé dite absente, puis retrouvée (panne d’un vieil Android) : « Réessayer » rend tout, sans rien effacer', async () => {
  closeVault({ notebook: [NOTE] }, { state: 'keyLost', code: 'KEY_ABSENT' });
  await openApp('/cahier');
  expect(await screen.findByText(TROUBLE_NOTICES.unreadable.text)).toBeOnTheScreen();
  await press(DIARY_WORDS.retry);
  expect(await screen.findByText(DIARY_WORDS.notRetried)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: DIARY_WORDS.startAgain })).toBeOnTheScreen();
  diaryVault.failure = null;
  await press(DIARY_WORDS.retry);
  expect(await screen.findByText(NOTE.text)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: DIARY_WORDS.startAgain })).toBeNull();
});

it.each([
  ['la panne est finie : tout revient', null, DIARY_WORDS.retried],
  [
    'le téléphone ne répond plus du tout : on ne sait rien de la clé',
    { state: 'unavailable', code: 'KEY_UNREAD' },
    DIARY_WORDS.notRetried,
  ],
])('« Repartir de zéro » regarde encore une fois avant d’effacer ; %s', async (_case, failure, words) => {
  closeVault({ notebook: [NOTE] }, { state: 'keyLost', code: 'KEY_ABSENT' });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await openApp('/cahier');
  await press(DIARY_WORDS.startAgain);
  Object.assign(diaryVault, { failure });
  const buttons = alert.mock.calls.at(-1)?.[2];
  await act(async () => buttons?.find(({ text }) => text === DIARY_WORDS.startAgain)?.onPress?.());
  expect(diaryVault.kept).toContain(NOTE.text);
  expect(screen.getByText(words)).toBeOnTheScreen();
  expect(screen.queryByText(NOTE.text) === null).toBe(failure !== null);
});

it('« illisible » conseille de réessayer avant de parler de repartir de zéro', () => {
  const { text } = TROUBLE_NOTICES.unreadable;
  expect(text.indexOf('Réessayez')).toBeGreaterThan(-1);
  expect(text.indexOf('Réessayez')).toBeLessThan(text.indexOf('repartir de zéro'));
});

it('l’accueil ne dit rien du coffre', async () => {
  closeVault({ notebook: [NOTE] });
  await openApp('/');
  expect(screen.queryByText(TROUBLE_NOTICES.notOpened.text)).toBeNull();
  expect(screen.queryByText(CHANGE_WORDS.notOpened)).toBeNull();
});

it('ce que gardait une version précédente se voit, et quitte les préférences', async () => {
  preferences.set(DIARY_KEY, JSON.stringify({ ...EMPTY_DIARY, notebook: [NOTE], isCardDark: true }));
  reloadDiary();
  await openApp('/cahier');
  expect(await screen.findByText(NOTE.text)).toBeOnTheScreen();
  expect(diaryVault.kept).toContain(NOTE.text);
  expect(preferences.get(DIARY_KEY)).not.toContain(NOTE.text);
  expect(JSON.parse(preferences.get(DIARY_KEY) ?? '{}')).toMatchObject({ isCardDark: true });
});
