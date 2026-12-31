// Chercher dans les livres : les titres, les mots, le passage ouvert au bon endroit, et le retour à la liste. Tout est inventé.
import { fireEvent, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { ScrollView, StyleSheet } from 'react-native';
import { loadBookPlace, saveBookPlace } from '../src/preferences/book-place';
import { createBookLibrary } from '../test/books/book-library';
import { FATHER_DOCUMENTS } from '../test/books/fantasy-book';
import { deliverBooks } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

deliverBooks(createBookLibrary(FATHER_DOCUMENTS));
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const field = () => screen.getByLabelText('Chercher dans les livres');
const type = (words: string) => fireEvent.changeText(field(), words);
/** La recherche travaille par tranches, après la dernière lettre. */
const findAnswer = (name: string | RegExp) => screen.findByRole('button', { name }, { timeout: 5000 });

it('« Livres » et « Pères de l’Église » ont le même champ, qui cherche dans tous les livres', async () => {
  await openApp('/peres');
  await press('Chercher dans les livres');
  expect(screen).toHavePathname('/livres/recherche');
  await openApp('/livres');
  await press('Chercher dans les livres');
  await type('vent');
  expect(await findAnswer('Le Bateau, Partie une, chapitre II Du vent.')).toBeOnTheScreen();
  expect(await findAnswer('Lettre au port, partie 1 Le vent souffle.')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Titres' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Dans le texte' })).toBeOnTheScreen();
});

it('un passage s’ouvre à son alinéa, mot marqué ; « Retour » ramène à la liste', async () => {
  saveBookPlace(preferences, 'bateau', { chapter: '2.1', line: 0, part: 0 });
  await openApp('/livres/recherche');
  await type('GRANDE mer');
  await userEvent.setup().press(await findAnswer('Le Bateau, Partie une, chapitre I La mer est grande.'));
  expect(screen).toHavePathname('/livre/bateau/1.1');
  const found = screen.getByTestId('book-line-1');
  expect(found).toHaveTextContent('La mer est grande.');
  const word = screen.getByText('grande', { exact: true });
  expect(StyleSheet.flatten(word.props.style)).toMatchObject({ textDecorationLine: 'underline' });
  const { scrollTo } = ScrollView.prototype as unknown as { readonly scrollTo: jest.Mock };
  scrollTo.mockClear();
  await fireEvent(screen.getByTestId('book-lines'), 'layout', {
    nativeEvent: { layout: { y: 50, height: 600 } },
  });
  await fireEvent(found, 'layout', { nativeEvent: { layout: { y: 100, height: 400 } } });
  expect(scrollTo.mock.calls).toEqual([[{ y: 150, animated: false }]]);
  // Un coup d'œil ne déplace pas « Vous en êtes là ».
  expect(loadBookPlace(preferences, 'bateau')).toMatchObject({ chapter: '2.1' });
  await press('Retour');
  expect(screen).toHavePathname('/livres/recherche');
  expect(field()).toHaveProp('value', 'GRANDE mer');
  expect(await findAnswer(/La mer est grande\.$/)).toBeOnTheScreen();
});

it('lire la suite, depuis un passage trouvé, reprend le fil du livre', async () => {
  saveBookPlace(preferences, 'bateau', { chapter: '2.1', line: 0, part: 0 });
  await openApp('/livre/bateau/1.1?ligne=1&debut=0&mots=mer');
  await press('Du vent. Chapitre suivant');
  expect(loadBookPlace(preferences, 'bateau')).toMatchObject({ chapter: '1.2', line: 0 });
});

it('la loupe d’un livre y cherche d’abord, puis dans tous', async () => {
  await openApp('/livre/bateau/1.1');
  await press('Chercher dans ce livre');
  expect(screen).toHavePathname('/livres/recherche');
  await type('souffle');
  expect(await findAnswer(/^Le Bateau, .* Il souffle\.$/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /Le vent souffle\.$/ })).toBeNull();
  await userEvent.setup().press(screen.getByRole('radio', { name: 'Chercher dans : Tous les livres' }));
  expect(await findAnswer(/Le vent souffle\.$/)).toBeOnTheScreen();
});

it('la table a la même loupe', async () => {
  await openApp('/livre/bateau');
  await press('Chercher dans ce livre');
  expect(screen).toHavePathname('/livres/recherche');
});

it('une phrase de Vigilia ne répond pas, et rien ne se dit trouvé', async () => {
  await openApp('/livres/recherche');
  await type('manque ici');
  expect(await screen.findByText('Aucun passage', {}, { timeout: 5000 })).toBeOnTheScreen();
});

it('« Chercher » montre les titres des livres, et mène à leurs mots', async () => {
  await openApp('/recherche');
  await fireEvent.changeText(screen.getByLabelText('Chercher dans l’app'), 'maree');
  expect(screen.getByRole('header', { name: 'Livres' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^La Marée/ })).toBeOnTheScreen();
  await press('Chercher ce mot dans les livres');
  expect(screen).toHavePathname('/livres/recherche');
  expect(field()).toHaveProp('value', 'maree');
});
