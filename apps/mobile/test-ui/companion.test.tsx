// Les écrans de la maquette, avec une bibliothèque qui a ses textes. Tous sont inventés : le dépôt est public.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});
beforeEach(() => void takeReadyPhone());

it.each([
  ['/', 'Jour inventé 23'],
  ['/recherche', 'Pour commencer'],
  ['/evangile', 'Voir dans la Bible'],
  ['/saison', 'Lire la Nativité'],
  ['/fetes', 'Grandes fêtes'],
  ['/chapelets', 'Couronne inventée'],
  ['/chapelet', 'Au départ'],
  ['/chapelet?chapelet=michel', 'Couronne inventée'],
  ['/chapelet?serie=joyful&mystere=1', 'Méditation inventée.'],
  ['/angelus', 'Prière angelus'],
  ['/oraison/pater', 'Prière pater'],
  ['/moment/matin', 'Pour continuer'],
  ['/prieres', 'Groupe inventé'],
  ['/saints', 'Saint inventé'],
  ['/saint/12-23', 'Saint inventé'],
  ['/livres', 'Livres'],
  ['/lectio', 'Lectio divina'],
  ['/confession', 'Se confesser pas à pas'],
  ['/examen', 'Partie inventée'],
  ['/examen/guide', 'Se confesser pas à pas'],
  ['/cahier', 'Mon cahier'],
  ['/reglages', 'Gestes et attitudes'],
  ['/messe', 'Introït'],
  ['/office', 'Office'],
  ['/moi', 'Mes intentions'],
  ['/decouvrir', 'Les saints'],
])('%s se dessine : « %s »', async (url, words) => {
  await openApp(url);
  expect((await screen.findAllByText(words, { includeHiddenElements: true })).length).toBeGreaterThan(0);
});

it('le chapelet avance, recule et se termine', async () => {
  await openApp('/chapelet');
  await press('Suivant');
  expect(screen.getByText('Mystère inventé')).toBeOnTheScreen();
  // Un appui trop proche du précédent est un rebond du doigt.
  jest.advanceTimersByTime(2000);
  await press('Prier la dizaine');
  expect(screen.getByText('Petit grain')).toBeOnTheScreen();
  jest.advanceTimersByTime(2000);
  await press('Précédent');
  expect(screen.getByText('Mystère inventé')).toBeOnTheScreen();
});

it('chercher : un mot tapé donne ce qui le porte, et la Bible reste à un appui', async () => {
  await openApp('/recherche');
  await userEvent.setup().type(screen.getByLabelText('Chercher dans l’app'), 'vepres');
  await press(/^Vêpres/);
  expect(screen).toHavePathname('/office');
});

it('une fête ouvre l’accueil à son jour', async () => {
  await openApp('/fetes');
  await press(/^Jour inventé 25, /);
  expect(screen).toHavePathname('/');
  expect(screen.getAllByText('Jour inventé 25').length).toBeGreaterThan(0);
});

it('la date de la dernière confession se choisit et se dit', async () => {
  await openApp('/confession');
  await press('Ma dernière confession : choisir une date');
  await press('Mardi 22 décembre 2026');
  expect(screen.getByText('Ma dernière confession, hier')).toBeOnTheScreen();
});
