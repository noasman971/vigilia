// Signets, surlignages et notes dans les livres : les gestes de la Bible, sur une phrase. Tout est inventé.
import { fireEvent, userEvent } from '@testing-library/react-native';
import { screen, within } from 'expo-router/testing-library';
import { AccessibilityInfo, Share, StyleSheet } from 'react-native';
import { BIBLE_NOTES_KEY } from '../src/screens/bible/bible-notes';
import { BOOK_NOTES_KEY, digestChapter, type BookMark } from '../src/screens/books/book-notes';
import { reloadBookNotes } from '../src/screens/books/use-book-notes';
import { describeWash } from '../src/screens/bible/highlight-paint';
import { createBookLibrary } from '../test/books/book-library';
import { FATHER_DOCUMENTS } from '../test/books/fantasy-book';
import { phoneAnswers } from './support/companion-ports';
import { deliverBooks } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

deliverBooks(
  createBookLibrary({
    ...FATHER_DOCUMENTS,
    'book/bateau/1.2': { lines: ['1. Le vent souffle. Il tourne ⟦enfin⟧. Il tombe.', 'Le calme vient.'] },
  }),
);
beforeEach(() => void takeReadyPhone());

const LINES = ['1. Le vent souffle. Il tourne ⟦enfin⟧. Il tombe.', 'Le calme vient.'];
const HERE = { book: 'bateau', chapter: '1.2', edition: digestChapter(LINES) };
const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const touch = (words: string) => userEvent.setup().press(screen.getByText(words, { exact: true }));
const readMarks = (): readonly BookMark[] =>
  (JSON.parse(preferences.get(BOOK_NOTES_KEY) ?? '{"marks":[]}') as { marks: BookMark[] }).marks;
const readStyle = (words: string) => StyleSheet.flatten(screen.getByText(words, { exact: true }).props.style);
const keep = (...marks: readonly BookMark[]) => {
  preferences.set(BOOK_NOTES_KEY, JSON.stringify({ marks }));
  reloadBookNotes();
};
const HIGHLIGHT: BookMark = {
  ...{ ...HERE, id: 'h-1', kind: 'highlight', color: 'gold', at: 3 },
  ...{ line: 0, start: 20, end: 36 },
};
const NOTE: BookMark = {
  ...{ ...HERE, id: 'n-1', kind: 'note', text: 'Ma note.', at: 2 },
  spans: [{ line: 1, start: 0, end: 15 }],
};
const BOOKMARK: BookMark = { ...HERE, id: 'b-1', kind: 'bookmark', at: 1 };

describe('dans la page', () => {
  it('on touche une phrase, on la surligne, et la couleur reste', async () => {
    await openApp('/livre/bateau/1.2');
    await touch('Le vent souffle.');
    expect(screen.getByText('Partie une, chapitre II : 1 phrase')).toBeOnTheScreen();
    expect(readStyle('Le vent souffle.')).toMatchObject({ textDecorationLine: 'underline' });
    await touch('enfin');
    expect(screen.getByText('Partie une, chapitre II : 2 phrases')).toBeOnTheScreen();
    await press('Surligner en rose');
    expect(readMarks()).toMatchObject([
      { kind: 'highlight', color: 'rose', line: 0, start: 3, end: 19, ...HERE },
      { kind: 'highlight', color: 'rose', line: 0, start: 20, end: 36 },
    ]);
    expect(readStyle('Le vent souffle.').backgroundColor).toBe(describeWash('rose', 'light'));
    expect(readStyle('Il tombe.').backgroundColor).toBeUndefined();
    await press('Ne plus choisir');
    expect(screen.queryByText(/phrases$/)).toBeNull();
    expect(readStyle('enfin').backgroundColor).toBe(describeWash('rose', 'light'));
    // Toucher de nouveau la même couleur l'ôte.
    await touch('Le vent souffle.');
    await press('Surligner en rose');
    expect(readMarks()).toHaveLength(1);
  });

  it('le numéro d’un paragraphe et une phrase de Vigilia ne se choisissent pas', async () => {
    await openApp('/livre/lettre/1.2');
    await touch('Il manque ici la page du phare.');
    expect(screen.queryByRole('button', { name: 'Copier' })).toBeNull();
  });

  it('le signet se pose sur le chapitre, et s’ôte', async () => {
    await openApp('/livre/bateau/1.2');
    const bookmark = () => screen.getByRole('button', { name: 'Signet sur ce chapitre' });
    expect(bookmark()).not.toBeSelected();
    await press('Signet sur ce chapitre');
    expect(bookmark()).toBeSelected();
    expect(readMarks()).toMatchObject([{ kind: 'bookmark', book: 'bateau', chapter: '1.2' }]);
    await press('Signet sur ce chapitre');
    expect(readMarks()).toEqual([]);
  });

  it('copier et partager disent l’auteur, le titre, le chapitre et le traducteur', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const message = [
      '« Le vent souffle. […] Il tombe. »',
      'Un marin, Le Bateau, Partie une, chapitre II',
      'Traduction : Une passagère',
    ].join('\n');
    await openApp('/livre/bateau/1.2');
    await touch('Le vent souffle.');
    await touch('Il tombe.');
    await press('Copier');
    expect(phoneAnswers.copied).toBe(message);
    await press('Partager');
    expect(screen.getByRole('image', { name: /Il tombe\. » Un marin$/ })).toBeOnTheScreen();
    await press('Envoyer le texte');
    expect(share).toHaveBeenCalledWith({ message });
  });

  it('une note s’écrit sur le passage, et une seule de ses phrases la rouvre', async () => {
    await openApp('/livre/bateau/1.2');
    await touch('Le vent souffle.');
    await touch('enfin');
    await press('Note');
    expect(screen).toHavePathname('/livre/bateau/note');
    expect(screen.getByText('Le vent souffle. Il tourne enfin.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Ma note'), 'Beau passage.');
    await press('Enregistrer');
    expect(screen).toHavePathname('/livre/bateau/1.2');
    expect(readMarks()).toMatchObject([{ kind: 'note', text: 'Beau passage.' }]);
    expect(preferences.get(BIBLE_NOTES_KEY)).toBeNull();
    await press('Ne plus choisir');
    await touch('enfin');
    await press('Note');
    expect(screen.getByLabelText('Ma note')).toHaveProp('value', 'Beau passage.');
    await press('Supprimer');
    expect(readMarks()).toEqual([]);
  });

  it('avec un lecteur d’écran, chaque phrase est un bouton qui dit sa couleur et sa note', async () => {
    keep(HIGHLIGHT, NOTE);
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    await openApp('/livre/bateau/1.2');
    const sentence = await screen.findByRole('button', { name: 'surligné en or : Il tourne enfin. ' });
    expect(screen.getByRole('button', { name: 'avec une note : Le calme vient.' })).toBeOnTheScreen();
    await userEvent.setup().press(sentence);
    expect(await screen.findByRole('button', { name: /Il tourne enfin/, selected: true })).toBeOnTheScreen();
  });

  it('un chapitre corrigé depuis ne montre pas la marque à une autre place', async () => {
    keep({ ...HIGHLIGHT, edition: 'autre' });
    await openApp('/livre/bateau/1.2');
    expect(readStyle('enfin').backgroundColor).toBeUndefined();
    expect(readMarks()).toHaveLength(1);
  });
});

it('l’adresse d’une note hors du texte le dit', async () => {
  await openApp('/livre/bateau/note?chapitre=1.2&passages=0.3.900');
  expect(screen.getByText('Ce passage n’est pas dans les livres de l’app.')).toBeOnTheScreen();
});

describe('« Mes versets », côté « Livres »', () => {
  const openBooks = async () => {
    await openApp('/bible/versets');
    await userEvent.setup().press(screen.getByRole('radio', { name: 'Marques : Livres' }));
  };

  it('montre les passages gardés, les trie, et les ouvre dans leur livre ; « Retour » y ramène', async () => {
    keep(HIGHLIGHT, NOTE, BOOKMARK);
    await openBooks();
    expect(screen.getByText('Il tourne enfin.')).toBeOnTheScreen();
    expect(screen.getByText('Ma note.')).toBeOnTheScreen();
    expect(screen.getByText('Chapitre entier')).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole('radio', { name: 'Montrer : Surlignés' }));
    expect(screen.queryByText('Ma note.')).toBeNull();
    await userEvent.setup().press(screen.getByText('Il tourne enfin.'));
    expect(screen).toHavePathname('/livre/bateau/1.2');
    await press('Retour');
    expect(screen).toHavePathname('/bible/versets');
  });

  it('vide, il dit quoi faire', async () => {
    await openBooks();
    expect(screen.getByText(/En lisant un livre, touchez une phrase/)).toBeOnTheScreen();
  });

  it('un texte qui a changé : la marque reste, avec sa note, et s’ôte à la main', async () => {
    keep({ ...NOTE, edition: 'autre' });
    await openBooks();
    expect(screen.getByText('Texte introuvable')).toBeOnTheScreen();
    expect(screen.getByText('Ma note.')).toBeOnTheScreen();
    expect(screen.queryByText('Le calme vient.')).toBeNull();
    await press('Ôter cette marque : Le Bateau, Partie une, chapitre II');
    expect(readMarks()).toEqual([]);
  });

  it('un livre que cette app n’a pas : ses marques ne disparaissent pas sans un mot', async () => {
    keep({ ...HIGHLIGHT, book: 'autre-livre' }, BOOKMARK);
    await openBooks();
    expect(screen.getByText('Une marque est dans un livre que cette app n’a pas.')).toBeOnTheScreen();
    expect(
      within(screen.getByRole('button', { name: /^Le Bateau/ })).getByText('Chapitre entier'),
    ).toBeTruthy();
    expect(readMarks()).toHaveLength(2);
  });
});
