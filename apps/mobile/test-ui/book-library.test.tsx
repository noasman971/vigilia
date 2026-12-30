// Deux bases sur le téléphone : la bibliothèque, et celle des livres à lire. Chaque écran lit la bonne.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import type { Library } from '../src/library/library-types';
import { readBookDocument } from '../test/books/fantasy-book';
import { deliverBooks, deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const makeSource = (id: string, name: string) => ({
  ...{ id, name, authors: ['Auteur inventé'], edition: 'Édition inventée', url: 'https://exemple.invalid/' },
  ...{ license: 'Licence inventée', rightsStatus: 'libre', documents: ['book/bateau'] },
});
const open = (readDocument: Library['readDocument']): Library => ({
  ...{ bibles: [], books: [], readChapter: () => [], readDocument, rosary: null },
  ...{ rows: { all: () => [] }, close: () => undefined },
});
// La bibliothèque a de vieux livres, d'avant leur base : personne ne les lit plus.
deliverLibrary(
  open((name) => {
    if (name === 'sources') return [makeSource('prieres', 'Prières inventées')];
    return name === 'books'
      ? { vieux: { title: 'Vieux livre', author: 'Un ancien', translator: null } }
      : null;
  }),
);
deliverBooks(
  open((name) =>
    name === 'sources' ? [makeSource('livre-bateau', 'Livre du bateau')] : readBookDocument(name),
  ),
);

beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

it('la liste et la lecture viennent de la base des livres', async () => {
  await openApp('/livres');
  expect(screen.queryByText('Vieux livre')).toBeNull();
  await press(/^Le Bateau/);
  await press('Commencer la lecture');
  expect(screen).toHavePathname('/livre/bateau/1.1');
  expect(screen.getByText('La mer est grande.')).toBeOnTheScreen();
});

it('« Sources et licences » nomme les sources des deux bases', async () => {
  await openApp('/reglages');
  await press(/^Sources et licences/);
  expect(screen.getByText('Prières inventées')).toBeOnTheScreen();
  expect(screen.getByText('Livre du bateau')).toBeOnTheScreen();
});
