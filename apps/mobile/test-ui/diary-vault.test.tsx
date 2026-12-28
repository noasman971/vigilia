// Examen, cahier et date de confession, gardés par le coffre : les écrans ne changent pas, et une panne se dit.
import { userEvent } from '@testing-library/react-native';
import { act, screen } from 'expo-router/testing-library';
import { Alert, AppState } from 'react-native';
import { DIARY_KEY, EMPTY_DIARY } from '../src/companion/diary';
import { openDiary, reloadDiary } from '../src/companion/use-diary';
import { DIARY_WORDS } from '../src/screens/confession/diary-trouble-words';
import { say } from '../src/ui/brief-notice';
import { diaryVault } from './support/fake-diary-vault';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const NOTE = { id: 'n1', kind: 'Note', date: '26 décembre', text: 'Une phrase neutre.', isDone: false };
const press = async (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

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
  await press('Supprimer la note');
  expect(diaryVault.kept).not.toContain(NOTE.text);
});

it('le coffre refuse d’écrire : la note reste à l’écran, et l’app le dit', async () => {
  await openApp('/cahier');
  diaryVault.writeFails = true;
  await userEvent.setup().type(screen.getByLabelText('Une résolution précise et réalisable'), NOTE.text);
  await press('Enregistrer');
  expect(await screen.findByText(DIARY_WORDS.notKept)).toBeOnTheScreen();
  expect(screen.getByText(NOTE.text)).toBeOnTheScreen();
});

it('le coffre ne s’ouvre pas : le cahier vide le dit ; au retour de l’app, les notes reviennent', async () => {
  const kept = JSON.stringify({ faults: {}, lastConfession: '', notebook: [NOTE] });
  Object.assign(diaryVault, { kept, failure: { state: 'unavailable', code: 'KEY_UNREAD' } });
  reloadDiary();
  const listen = jest.spyOn(AppState, 'addEventListener');
  await openApp('/cahier');
  expect(await screen.findByText(DIARY_WORDS.notOpened)).toBeOnTheScreen();
  expect(screen.queryByText(NOTE.text)).toBeNull();
  diaryVault.failure = null;
  await act(async () => {
    for (const [, tell] of listen.mock.calls) tell('active');
  });
  expect(await screen.findByText(NOTE.text)).toBeOnTheScreen();
});

it('clé perdue : rien ne s’efface seul ; « Repartir de zéro » rend un cahier qui s’écrit', async () => {
  Object.assign(diaryVault, { kept: '{}', failure: { state: 'keyLost', code: 'KEY_ABSENT' } });
  reloadDiary();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await openApp('/cahier');
  expect(alert).toHaveBeenCalledTimes(1);
  const [title, , buttons] = alert.mock.calls[0] ?? [];
  expect(title).toBe(DIARY_WORDS.unreadableTitle);
  expect(diaryVault.kept).toBe('{}');
  await act(async () => buttons?.find(({ text }) => text === DIARY_WORDS.startAgain)?.onPress?.());
  expect(diaryVault.kept).toBeNull();
  await act(async () => openDiary());
  expect(alert).toHaveBeenCalledTimes(1);
});

it('l’accueil ne dit rien du coffre', async () => {
  diaryVault.failure = { state: 'unavailable', code: 'KEY_UNREAD' };
  reloadDiary();
  await openApp('/');
  expect(screen.queryByText(DIARY_WORDS.notOpened)).toBeNull();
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
