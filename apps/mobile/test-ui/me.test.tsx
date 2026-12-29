// « Moi » : un prénom et une image, des intentions. Tout se garde sur le téléphone, et un échec se dit.
import { cleanup, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { DIARY_CONTENT } from '../src/companion/diary-secrets';
import { reloadDiary } from '../src/companion/use-diary';
import { MAX_INTENTIONS, PERSONAL_KEY, type Personal } from '../src/personal/personal';
import { reloadPersonal } from '../src/personal/use-personal';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { diaryVault } from './support/fake-diary-vault';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const readKept = (): Personal | null => JSON.parse(preferences.get(PERSONAL_KEY) ?? 'null');
const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const getField = () => screen.getByLabelText('Pour qui, ou pour quoi, voulez-vous prier ?');

async function confide(text: string) {
  await press(/^Confier une intention/);
  await userEvent.setup().type(getField(), text);
  await press('Confier');
}

/** Garde ce que « Moi » tient en mémoire, et le fait relire. */
function keepLive(personal: Partial<Personal>) {
  preferences.set(PERSONAL_KEY, JSON.stringify(personal));
  reloadPersonal();
}

beforeEach(() => void takeReadyPhone());
afterEach(() => jest.restoreAllMocks());

it('une intention se confie, se dit exaucée, et ne part qu’après une question', async () => {
  const user = userEvent.setup();
  await openApp('/moi');
  await press(/^Confier une intention/);
  expect(screen.getByRole('button', { name: 'Confier' })).toBeDisabled();
  await press('Fermer');

  await confide('Pour la paix');
  const check = () => screen.getByRole('checkbox', { name: 'Exaucée : Pour la paix' });
  expect(check()).not.toBeChecked();
  await user.press(check());
  expect(check()).toBeChecked();
  expect(readKept()?.intentions).toMatchObject([{ text: 'Pour la paix', isGranted: true }]);

  await press('Supprimer l’intention : Pour la paix');
  expect(screen.getByRole('header', { name: 'Supprimer cette intention ?' })).toBeOnTheScreen();
  expect(readKept()?.intentions).toHaveLength(1);
  await press('Oui, supprimer');
  expect(readKept()?.intentions).toEqual([]);
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('une intention que le téléphone ne garde pas : l’app le dit, garde les mots, et ne la double pas ensuite', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  await openApp('/moi');
  const write = jest.spyOn(preferences, 'set').mockImplementation(() => {
    throw new Error('database or disk is full');
  });
  await confide('Pour la paix');
  expect(screen.getByText('L’intention n’a pas pu être gardée.')).toBeOnTheScreen();
  expect(getField()).toHaveDisplayValue('Pour la paix');
  expect(readKept()).toBeNull();

  write.mockRestore();
  await press('Confier');
  expect(readKept()?.intentions).toMatchObject([{ text: 'Pour la paix', isGranted: false }]);
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  expect(screen.queryByText('L’intention n’a pas pu être gardée.')).toBeNull();
});

it('la liste pleine : l’app le dit avant d’écrire, et n’efface aucune ancienne intention', async () => {
  const FULL = /^Votre liste est pleine : 200 intentions\./;
  const intentions = Array.from({ length: MAX_INTENTIONS - 1 }, (_, rank) => ({
    ...{ id: `i${rank}`, text: `Intention ${rank}`, isGranted: false },
  }));
  keepLive({ intentions });
  await openApp('/moi');
  await confide('La deux centième');
  expect(screen.queryByText(FULL)).toBeNull();
  expect(readKept()?.intentions).toHaveLength(MAX_INTENTIONS);

  await confide('Une de plus');
  expect(screen.getByText(FULL)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Confier' })).toBeDisabled();
  expect(getField()).toHaveDisplayValue('Une de plus');
  expect(readKept()?.intentions.at(-1)?.text).toBe('Intention 198');
  expect(readKept()?.intentions[0]?.text).toBe('La deux centième');
});

it('un favori des mystères lumineux se saute quand ils sont éteints, et revient avec eux', async () => {
  keepLive({
    favourites: [
      { kind: 'rosary', id: 'joyful' },
      { kind: 'rosary', id: 'luminous' },
    ],
  });
  await openApp('/moi');
  expect(screen.getByRole('button', { name: /^Mystères joyeux/ })).toBeOnTheScreen();
  expect(screen.queryByText('Mystères lumineux')).toBeNull();
  expect(readKept()?.favourites).toHaveLength(2);
  await cleanup();
  createSettingsSession(preferences).update({ showLuminousMysteries: true });
  await openApp('/moi');
  expect(screen.getByRole('button', { name: /^Mystères lumineux/ })).toBeOnTheScreen();
});

it('le prénom et l’image se choisissent dans « Mon profil », et se retrouvent au lancement suivant', async () => {
  const user = userEvent.setup();
  await openApp('/moi');
  await press('Moi, ajouter mon prénom');
  await user.type(screen.getByLabelText('Mon prénom'), 'Anne ');
  const portraits = screen.getAllByRole('radio', { name: /^Mon image : / });
  const other = portraits.findIndex(({ props }) => !props.accessibilityState.checked);
  await user.press(portraits[other]!);
  expect(screen.getAllByRole('radio', { name: /^Mon image : / })[other]).toBeChecked();
  expect(readKept()?.firstName).toBe('Anne');

  await cleanup();
  await openApp('/moi');
  await press('Anne, mon profil');
  const states = screen
    .getAllByRole('radio', { name: /^Mon image : / })
    .map(({ props }) => props.accessibilityState.checked);
  expect(states.flatMap((isChecked, index) => (isChecked ? [index] : []))).toEqual([other]);
});

it('les favoris : les cinq derniers, puis tous à la demande ; une touche ouvre la prière', async () => {
  const hours = ['lauds', 'prime', 'terce', 'sext', 'none', 'vespers', 'compline'];
  keepLive({ favourites: hours.map((id) => ({ kind: 'hour', id })) });
  await openApp('/moi');
  const listed = () => screen.getAllByRole('button', { name: /^(?!Retirer).*Office divin$/ }).length;
  expect(listed()).toBe(5);
  expect(screen.getByRole('button', { name: /^Complies/ })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Laudes/ })).toBeNull();
  await press('Voir les 7 favoris');
  expect(listed()).toBe(7);
  await press(/^Laudes/);
  expect(screen).toHavePathname('/office');
  expect(screen.getByRole('header', { name: 'Laudes' })).toBeOnTheScreen();
});

it('le cœur d’un favori l’ôte, même une heure, dont l’écran n’a plus de cœur', async () => {
  const [hour, prayer] = [
    { kind: 'hour', id: 'lauds' },
    { kind: 'prayer', id: 'salve-regina' },
  ] as const;
  keepLive({ favourites: [hour, prayer] });
  await openApp('/moi');
  await press('Retirer des favoris : Laudes');
  expect(readKept()?.favourites).toEqual([prayer]);
  expect(screen.queryByRole('button', { name: /Laudes/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Retirer des favoris : Salve Regina' })).toBeOnTheScreen();
  expect(screen).toHavePathname('/moi');
});

it('« Mon cahier » ne dit rien de ce qu’il contient, pas même un nombre', async () => {
  const note = { id: 'n1', kind: 'Note', date: '23 décembre', text: 'Un mot neutre', isDone: false };
  diaryVault.kept = DIARY_CONTENT.serialize({ faults: {}, lastConfession: '', notebook: [note] });
  reloadDiary();
  await openApp('/moi');
  expect(screen.getByRole('button', { name: /^Mon cahier/ })).toHaveAccessibleName(
    /Résolutions, conseils, pénitence$/,
  );
  await press(/^Mon cahier/);
  expect(screen).toHavePathname('/cahier');
  expect(await screen.findByText('Un mot neutre')).toBeOnTheScreen();
});

it('le cierge : ouvrir une prière l’allume pour la journée, et « Moi » le montre', async () => {
  await openApp('/moi');
  await press('Cette semaine. Une prière allume le cierge du jour.');
  expect(screen.getByRole('header', { name: 'Décembre 2026' })).toBeOnTheScreen();
  expect(screen.queryByLabelText(/cierge allumé$/)).toBeNull();
  await cleanup();
  await openApp('/priere/salve-regina');
  expect(readKept()?.prayedDays).toEqual(['2026-12-23']);
  await cleanup();
  await openApp('/moi');
  await press('1 jour de suite. Votre cierge est allumé.');
  expect(screen.getByLabelText('Mercredi 23 décembre, cierge allumé')).toBeOnTheScreen();
  expect(screen.getAllByLabelText(/cierge allumé$/)).toHaveLength(1);
});
