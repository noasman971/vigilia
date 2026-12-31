// « Parole d'un Père », à l'accueil. Livres inventés : le dépôt est public.
import { userEvent } from '@testing-library/react-native';
import { screen, within } from 'expo-router/testing-library';
import { Share } from 'react-native';
import { createBookLibrary } from '../test/books/book-library';
import { FATHER_DOCUMENTS } from '../test/books/fantasy-book';
import { deliverBooks } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const LINE = 'Le vent souffle. Il faut rentrer.';
const QUOTES = {
  // Aujourd'hui, dans ces essais, est le 23 décembre 2026.
  '12-23': ['lettre', '1.1', 0, 0, 16],
  '12-24': ['lettres', '1.1', 0, 0, 14],
};
const books = {
  ...FATHER_DOCUMENTS,
  'book/lettre/1.1': { lines: [LINE] },
  'links/quotes': QUOTES,
};
deliverBooks(createBookLibrary(books));
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

it('dit la parole, le Père, le livre et le chapitre, sans parler de la fête', async () => {
  await openApp('/');
  expect(screen.getByRole('header', { name: 'Parole d’un Père' })).toBeOnTheScreen();
  const block = within(screen.getByRole('button', { name: /Le vent souffle\./ }));
  expect(block.getByText('« Le vent souffle. »')).toBeOnTheScreen();
  expect(block.getByText('Saint Timon du Phare')).toBeOnTheScreen();
  expect(block.getByText('Lettre au port, partie 1')).toBeOnTheScreen();
});

it('ouvre le livre à cet endroit', async () => {
  await openApp('/');
  await press(/Le vent souffle\./);
  expect(screen).toHavePathname('/livre/lettre/1.1');
  expect(screen).toHaveSearchParams({ livre: 'lettre', chapitre: '1.1', ligne: '0', debut: '0', fin: '16' });
});

it('se partage avec sa source', async () => {
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
  await openApp('/');
  await press('Partager cette parole');
  await press('Envoyer le texte');
  expect(share).toHaveBeenCalledWith({
    message:
      '« Le vent souffle. »\nSaint Timon du Phare, Lettre au port, partie 1\nTraduction : Une passagère',
  });
});

it('suit le jour choisi dans le calendrier', async () => {
  await openApp('/');
  await press(/^Jeudi 24 décembre, /);
  expect(screen.getByText('« Salut à l’île. »')).toBeOnTheScreen();
  expect(screen.queryByText('« Le vent souffle. »')).toBeNull();
  // Un jour sans parole ne laisse pas de titre seul.
  await press(/^Vendredi 25 décembre, /);
  expect(screen.queryByText('Parole d’un Père')).toBeNull();
});
