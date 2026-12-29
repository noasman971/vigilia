// Angélus et Regina cæli quand la bibliothèque a l'Angélus : une seule page, le choix toute l'année, un seul favori. Son texte
// est inventé : le dépôt est public.
import { cleanup, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { PERSONAL_KEY } from '../src/personal/personal';
import { reloadPersonal } from '../src/personal/use-personal';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});
beforeEach(() => void takeReadyPhone());

const ANGELUS = { kind: 'angelus', id: 'angelus' };
const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const getChoice = (name: string) => screen.getByRole('radio', { name: `Prière : ${name}` });
const choose = (name: string) => userEvent.setup().press(getChoice(name));
const readFavourites = () => JSON.parse(preferences.get(PERSONAL_KEY) ?? '{}').favourites;

function expectAngelus() {
  expect(getChoice('Angélus')).toBeChecked();
  expect(screen.getByRole('header', { name: 'Prière angelus' })).toBeOnTheScreen();
  expect(screen.getByText('Texte inventé angelus.')).toBeOnTheScreen();
  // « Source » ne vaut que pour un texte de la base.
  expect(screen.queryByRole('button', { name: /^Source/ })).toBeNull();
}
function expectRegina() {
  expect(getChoice('Regina cæli')).toBeChecked();
  expect(screen.getByRole('header', { name: 'Regina cæli' })).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Regína cæli/)).toBeOnTheScreen();
}

it('hors du temps pascal, l’Angélus ; le Regina cæli est à une touche, et l’on revient', async () => {
  await openApp('/angelus');
  expectAngelus();
  await choose('Regina cæli');
  expectRegina();
  await choose('Angélus');
  expectAngelus();
});

it('au temps pascal, le Regina cæli ; l’Angélus se lit encore, à une touche', async () => {
  jest.setSystemTime(new Date(2027, 2, 28, 12));
  await openApp('/angelus');
  expectRegina();
  await choose('Angélus');
  expectAngelus();
});

it('la liste des prières, la recherche et une ancienne adresse mènent à cette page', async () => {
  await openApp('/prieres');
  await press('Prière angelus');
  expect(screen).toHavePathname('/angelus');
  expectAngelus();
  await cleanup();
  await openApp('/recherche');
  await userEvent.setup().type(screen.getByLabelText('Chercher dans l’app'), 'angelus');
  await press(/^Angélus et Regina cæli/);
  expect(screen).toHavePathname('/angelus');
  await cleanup();
  await openApp('/oraison/angelus');
  expectAngelus();
  await cleanup();
  await openApp('/priere/regina-caeli');
  expectRegina();
});

it('un seul cœur pour les deux prières ; un ancien favori est le même', async () => {
  preferences.set(PERSONAL_KEY, JSON.stringify({ favourites: [{ kind: 'companion', id: 'angelus' }] }));
  reloadPersonal();
  await openApp('/angelus');
  const heart = () => screen.getByRole('button', { name: 'Favori' });
  expect(heart()).toBeSelected();
  await choose('Regina cæli');
  expect(heart()).toBeSelected();
  await press('Favori');
  expect(readFavourites()).toEqual([]);
  await press('Favori');
  expect(readFavourites()).toEqual([ANGELUS]);
  await cleanup();
  await openApp('/moi');
  await press(/^Angélus et Regina cæli/);
  expect(screen).toHavePathname('/angelus');
});
