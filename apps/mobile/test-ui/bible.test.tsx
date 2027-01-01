// La Bible à l'écran : ouvrir un passage, choisir une version ou deux, marquer, partager, chercher, avec ou sans
// bibliothèque. Les Bibles sont de fantaisie (« Verset 3 de jn 1, fillion. »), le psautier latin est le vrai.
import { act, fireEvent, userEvent, within } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { ScrollView, Share } from 'react-native';
import { DIARY_KEY, EMPTY_DIARY, type Diary } from '../src/companion/diary';
import type { Library, LibraryState } from '../src/library/library-types';
import { BIBLE_NOTES_KEY, MAX_MARKS, type BibleNotes } from '../src/screens/bible/bible-notes';
import { say } from '../src/ui/brief-notice';
import { ICON_SHAPES } from '../src/ui/icon-shapes';
import { createFantasyLibrary, describeVerse, writeVerse } from '../test/screens/bible/fantasy-bibles';
import {
  FANTASY_COMMENTARIES,
  LONG_PASSAGE,
  WITHOUT_FATHERS,
} from '../test/screens/bible/fantasy-commentaries';
import { openApp, preferences, takeReadyPhone } from './support/phone';

/** Bibliothèque du téléphone, que le test fait avancer. Le reste du module est le vrai code. */
const mockLibrary = {
  state: { status: 'installing', receivedBytes: 0, totalBytes: null } as LibraryState,
  retry: jest.fn(),
  listeners: new Set<() => void>(),
};
jest.mock('../src/library/library-context', () => {
  const { createElement, useSyncExternalStore } = jest.requireActual<typeof import('react')>('react');
  const actual = jest.requireActual<typeof import('../src/library/library-context')>(
    '../src/library/library-context',
  );
  const subscribe = (listener: () => void) => {
    mockLibrary.listeners.add(listener);
    return () => mockLibrary.listeners.delete(listener);
  };
  function LibraryProvider({ children }: { readonly children: ReactNode }) {
    const state = useSyncExternalStore(subscribe, () => mockLibrary.state);
    return createElement(actual.LibraryValueProvider, { state, retry: mockLibrary.retry, children });
  }
  return { ...actual, LibraryProvider };
});

/** Mots cherchés : l'un au début de la Bible, l'autre à la fin, un troisième dans tous les versets. */
const fantasy = createFantasyLibrary({
  texts: {
    [describeVerse('fillion', 'gn', 1, 2)]: 'Le cœur de Noé.',
    [describeVerse('fillion', 'ap', 2, 3)]: 'Un cœur nouveau.',
    [describeVerse('crampon', 'gn', 1, 2)]: 'Un cœur ailleurs.',
  },
});
const cramponOnly = createFantasyLibrary({ bibles: ['crampon'] });
const commented = createFantasyLibrary({ documents: FANTASY_COMMENTARIES });
const commentedWithoutFathers = createFantasyLibrary({ documents: WITHOUT_FATHERS });
const deliver = (library: Library): LibraryState => ({ status: 'ready', library });
const INSTALLING: LibraryState = { status: 'installing', receivedBytes: 0, totalBytes: null };
/** Ce que dit `device-library.ts` d'une app construite sans elle. */
const NOT_SHIPPED: LibraryState = {
  ...{ status: 'failed', reason: 'unreadable' },
  detail: "L'app a été construite sans bibliothèque (bibliotheque.db).",
};

const readNotes = () => JSON.parse(preferences.get(BIBLE_NOTES_KEY) ?? 'null') as BibleNotes | null;
const keep = (notes: Partial<BibleNotes>) => preferences.set(BIBLE_NOTES_KEY, JSON.stringify(notes));
/** Un nom dit au lecteur d'écran garde ses espaces insécables : ils ne comptent pas ici. */
const named = (name: string) => ({
  name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s')}$`),
});
const button = (name: string) => screen.getByRole('button', named(name));
const queryButton = (name: string) => screen.queryByRole('button', named(name));
const press = (name: string) => userEvent.setup().press(button(name));
const choose = (name: string) => userEvent.setup().press(screen.getByRole('radio', named(name)));
const wait = (milliseconds: number) => act(async () => void jest.advanceTimersByTime(milliseconds));

const becomes = (state: LibraryState) =>
  act(async () => {
    mockLibrary.state = state;
    for (const listener of mockLibrary.listeners) listener();
  });
/** Ouvre l'app avec les quatre Bibles ; `notes` : ce que le téléphone a déjà gardé. */
async function openBible(url = '/bible', notes: Partial<BibleNotes> = {}) {
  if (Object.keys(notes).length > 0) keep(notes);
  // Les marques se relisent au départ de l'app.
  jest
    .requireActual<typeof import('../src/screens/bible/use-bible-notes')>(
      '../src/screens/bible/use-bible-notes',
    )
    .reloadBibleNotes();
  await openApp(url);
}
const expectChapter = (chapter: string, version: string) => {
  expect(button(`${chapter}, choisir un livre et un chapitre`)).toBeOnTheScreen();
  expect(button(`${version}, changer de version`)).toBeOnTheScreen();
};
/** Lit un verset à l'écran, dans un alinéa ou sur sa ligne. */
const queryVerse = (bible: string, book: string, chapter: number, verse: number) =>
  screen.queryByText(new RegExp(`(^|\\s)${writeVerse(bible, book, chapter, verse).replace('.', '\\.')}$`));
const expectVerses = (bible: string, book: string, chapter: number, count: number) => {
  for (let verse = 1; verse <= count; verse += 1) {
    expect([verse, queryVerse(bible, book, chapter, verse)]).toEqual([verse, expect.anything()]);
  }
};

/** Le vrai psautier latin : ses versets se lisent et se choisissent. */
const expectLatinPsalm = () =>
  expect(screen.getByRole('button', { name: /^Verset 1 : \p{L}.{20}/u })).toBeOnTheScreen();

beforeEach(() => {
  takeReadyPhone();
  mockLibrary.state = deliver(fantasy);
});
afterEach(() => jest.restoreAllMocks());

describe('ouvrir un passage', () => {
  it('l’adresse d’avant (« psaume ») mène au même psaume, dans la Bible choisie', async () => {
    await openBible('/bible?psaume=109&verset=3');
    expectChapter('Psaume 109', 'Fillion');
    expect(queryVerse('fillion', 'ps', 109, 3)).toBeOnTheScreen();
  });

  it('dans la Bible Crampon, le même psaume a un autre numéro', async () => {
    await openBible('/bible?psaume=109&verset=3', { bible: 'crampon' });
    expectChapter('Psaume 110', 'Crampon');
    expect(readNotes()?.place).toEqual({ bible: 'crampon', book: 'ps', chapter: 110 });
  });

  it('l’adresse d’aujourd’hui ouvre sa version, sans changer celle que le lecteur a choisie', async () => {
    await openBible('/bible?livre=jn&chapitre=3&verset=16&version=tours', { bible: 'vulgate' });
    expectChapter('Saint Jean 3', 'Tours');
    expect(readNotes()?.bible).toBe('vulgate');
  });

  it('la page va au verset demandé, une fois posée', async () => {
    const { scrollTo } = ScrollView.prototype as unknown as { readonly scrollTo: jest.Mock };
    await openBible('/bible?livre=ps&chapitre=109&verset=7');
    scrollTo.mockClear();
    const line = button(`Verset 7 : ${writeVerse('fillion', 'ps', 109, 7)}`);
    await fireEvent(line.parent!, 'layout', { nativeEvent: { layout: { y: 100 } } });
    await fireEvent(line, 'layout', { nativeEvent: { layout: { y: 700 } } });
    expect(scrollTo.mock.calls).toEqual([[{ y: 760, animated: false }]]);
  });

  it('rouvre le dernier chapitre lu', async () => {
    await openBible('/bible', { bible: 'tours', place: { bible: 'tours', book: 'lc', chapter: 2 } });
    expectChapter('Saint Luc 2', 'Tours');
  });

  it('une adresse qui n’existe pas ouvre un autre chapitre, sans oublier le dernier lu', async () => {
    const place = { bible: 'fillion', book: 'lc', chapter: 2 };
    await openBible('/bible?livre=jn&chapitre=99', { place });
    expectChapter('Saint Luc 2', 'Fillion');
    expect(readNotes()?.place).toEqual(place);
  });
});

describe('choisir', () => {
  it('un livre et un chapitre, dans la feuille ; le chapitre se retient', async () => {
    await openBible();
    await press('Saint Jean 1, choisir un livre et un chapitre');
    expect(button('Saint Jean 1')).toBeSelected();
    await choose('Montrer : Ancien Testament');
    await press('Joël');
    expect(queryButton('Joël 4')).toBeNull();
    await press('Joël 3');
    expectChapter('Joël 3', 'Fillion');
    expectVerses('fillion', 'jl', 3, 21);
    expect(readNotes()?.place).toEqual({ bible: 'fillion', book: 'jl', chapter: 3 });
  });

  it('la feuille des livres a les chapitres de la Bible qu’on lit : Joël 4 chez Crampon', async () => {
    await openBible('/bible?livre=jl&chapitre=3&version=crampon', { bible: 'crampon' });
    await press('Joël 3, choisir un livre et un chapitre');
    await press('Joël 4');
    expectChapter('Joël 4', 'Crampon');
  });

  it('une autre version : le même endroit, à son numéro', async () => {
    await openBible('/bible?livre=ps&chapitre=109');
    await press('Fillion, changer de version');
    await choose('Bible Crampon. Détail de Bible Crampon.');
    expectChapter('Psaume 110', 'Crampon');
    expectVerses('crampon', 'ps', 110, 7);
    expect(readNotes()).toMatchObject({ bible: 'crampon', place: { bible: 'crampon', chapter: 110 } });
  });

  it('le chapitre suivant, puis le précédent', async () => {
    await openBible('/bible?livre=jl&chapitre=3');
    await userEvent.setup().press(screen.getByText('Chapitre suivant'));
    expectChapter('Abdias 1', 'Fillion');
    await userEvent.setup().press(screen.getByText('Chapitre précédent'));
    expectChapter('Joël 3', 'Fillion');
  });

  it('un verset par ligne, ou à la suite', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    expect(queryButton(`Verset 3 : ${writeVerse('fillion', 'jn', 2, 3)}`)).toBeNull();
    await press('Options de lecture');
    await choose('Versets : Un par ligne');
    expect(button(`Verset 3 : ${writeVerse('fillion', 'jn', 2, 3)}`)).toBeOnTheScreen();
    expect(readNotes()?.layout).toBe('lines');
  });
});

describe('deux versions côte à côte', () => {
  it('la seconde se choisit, se retient, et s’ôte', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await press('Fillion, changer de version');
    await choose('Seconde version : Vulgate');
    expectChapter('Saint Jean 2', 'Fillion et Vulgate');
    expectVerses('fillion', 'jn', 2, 25);
    expectVerses('vulgate', 'jn', 2, 25);
    expect(readNotes()?.second).toBe('vulgate');
    await press('Fillion et Vulgate, changer de version');
    await choose('Seconde version : Aucune');
    expectChapter('Saint Jean 2', 'Fillion');
    expect(queryVerse('vulgate', 'jn', 2, 1)).toBeNull();
  });

  it('un psaume que l’hébreu coupe en deux : les deux psaumes entiers, dessous', async () => {
    await openBible('/bible?psaume=9', { second: 'crampon' });
    expectChapter('Psaume 9', 'Fillion et Crampon');
    expectVerses('fillion', 'ps', 9, 39);
    expectVerses('crampon', 'ps', 9, 21);
    expectVerses('crampon', 'ps', 10, 18);
    expect(screen.getByRole('header', named('Bible Crampon, psaume 9'))).toBeOnTheScreen();
    expect(screen.getByRole('header', named('Bible Crampon, psaume 10'))).toBeOnTheScreen();
  });

  it('Malachie 3 de Crampon répond aux chapitres 3 et 4 de la Vulgate', async () => {
    await openBible('/bible?livre=ml&chapitre=3&version=crampon', { bible: 'crampon', second: 'vulgate' });
    expectVerses('crampon', 'ml', 3, 24);
    expectVerses('vulgate', 'ml', 3, 18);
    expectVerses('vulgate', 'ml', 4, 6);
  });

  it('un long chapitre paraît en deux temps, mais en entier', async () => {
    await openBible('/bible?livre=lc&chapitre=1', { second: 'tours' });
    expectVerses('fillion', 'lc', 1, 80);
    expectVerses('tours', 'lc', 1, 80);
  });
});

describe('marquer des versets', () => {
  const verse = (number: number, marks = '') =>
    `Verset ${number}${marks} : ${writeVerse('fillion', 'ps', 109, number)}`;

  it('surligner : la couleur se voit, se dit, se garde, et s’ôte', async () => {
    await openBible('/bible?psaume=109');
    await press(verse(2));
    await press(verse(3));
    expect(screen.getByText('Psaume 109, 2-3')).toBeOnTheScreen();
    await press('Surligner en or');
    expect(button('Surligner en or')).toBeSelected();
    expect(button(verse(2, ', surligné en or'))).toBeSelected();
    await press('Ne plus choisir');
    expect(queryButton('Surligner en or')).toBeNull();
    expect(readNotes()?.marks).toMatchObject([
      { kind: 'highlight', bible: 'fillion', book: 'ps', chapter: 109, verse: 2, color: 'gold' },
      { kind: 'highlight', bible: 'fillion', book: 'ps', chapter: 109, verse: 3, color: 'gold' },
    ]);
    await press(verse(2, ', surligné en or'));
    await press('Surligner en or');
    expect(readNotes()?.marks).toHaveLength(1);
    expect(button(verse(2))).toBeOnTheScreen();
  });

  it('un surlignage de Fillion se voit dans la Crampon, au même verset', async () => {
    const place = { bible: 'fillion', book: 'ps', chapter: 109 };
    await openBible('/bible?livre=ps&chapitre=110&version=crampon', {
      marks: [{ ...place, id: 'h-1', kind: 'highlight', verse: 2, color: 'rose', at: 1 }],
    });
    const text = writeVerse('crampon', 'ps', 110, 2);
    expect(button(`Verset 2, surligné en rose : ${text}`)).toBeOnTheScreen();
  });

  it('noter, dans un alinéa : la note se garde, se retrouve, et s’efface', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await userEvent.setup().press(queryVerse('fillion', 'jn', 2, 5)!);
    await press('Note');
    expect(screen.getByRole('header', named('Saint Jean 2, 5'))).toBeOnTheScreen();
    expect(button('Enregistrer')).toBeDisabled();
    await userEvent.setup().type(screen.getByLabelText('Ma note'), 'ma note');
    await press('Enregistrer');
    expectChapter('Saint Jean 2', 'Fillion');
    expect(readNotes()?.marks).toMatchObject([{ kind: 'note', verses: [5], text: 'ma note' }]);
    // Le verset est encore choisi : la même note se rouvre.
    await press('Note');
    expect(screen.getByLabelText('Ma note')).toHaveDisplayValue('ma note');
    await press('Supprimer');
    expect(readNotes()?.marks).toEqual([]);
  });

  it('une note qui n’a pas pu être gardée le dit, et le texte reste', async () => {
    await openBible('/bible/note?livre=jn&chapitre=2&version=fillion&versets=5');
    await userEvent.setup().type(screen.getByLabelText('Ma note'), 'ma note');
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(preferences, 'set').mockImplementation(() => {
      throw new Error('disque plein');
    });
    await press('Enregistrer');
    expect(screen.getByText('La note n’a pas pu être gardée.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ma note')).toHaveDisplayValue('ma note');
  });

  describe('quitter la page d’une note', () => {
    // Les quelques mots d'un test précédent ne doivent pas répondre pour celui-ci.
    beforeEach(() => say(''));
    const NOTE = '/bible/note?livre=jn&chapitre=2&version=fillion&versets=5';
    const type = (text: string) => userEvent.setup().type(screen.getByLabelText('Ma note'), text);
    const listTexts = () => readNotes()?.marks.map((mark) => mark.kind === 'note' && mark.text) ?? [];
    const FORMER: BibleNotes['marks'] = [
      {
        ...{ bible: 'fillion', book: 'jn', chapter: 2 },
        ...{ id: 'n-1', kind: 'note', verses: [5], text: 'avant', at: 1 },
      },
    ];

    it('« Retour » garde la note commencée, et elle se rouvre', async () => {
      await openBible('/bible?livre=jn&chapitre=2');
      await userEvent.setup().press(queryVerse('fillion', 'jn', 2, 5)!);
      await press('Note');
      await type('ma note');
      await press('Retour');
      expect(listTexts()).toEqual(['ma note']);
      expect(screen.getByText('Note gardée.')).toBeOnTheScreen();
      await press('Note');
      expect(screen.getByLabelText('Ma note')).toHaveDisplayValue('ma note');
    });

    it('une ancienne note changée se garde aussi ; vidée, ou laissée telle quelle, elle reste', async () => {
      await openBible(NOTE, { marks: FORMER });
      await type(' et après');
      await press('Retour');
      expect(listTexts()).toEqual(['avant et après']);
      await openBible(NOTE, { marks: FORMER });
      await userEvent.setup().clear(screen.getByLabelText('Ma note'));
      await press('Retour');
      expect(listTexts()).toEqual(['avant']);
      await openBible(NOTE, { marks: FORMER });
      await press('Retour');
      expect(readNotes()?.marks).toEqual(FORMER);
    });

    it('supprimer une note qu’on vient de changer la supprime vraiment', async () => {
      await openBible(NOTE, { marks: FORMER });
      await type(' et après');
      await press('Supprimer');
      expect(listTexts()).toEqual([]);
    });

    it('supprimée sur un téléphone qui refuse d’écrire, elle ne revient pas en quittant', async () => {
      await openBible(NOTE, { marks: FORMER });
      jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      const set = jest.spyOn(preferences, 'set').mockImplementation(() => {
        throw new Error('disque plein');
      });
      await press('Supprimer');
      expect(screen.getByText('La note n’a pas pu être gardée.')).toBeOnTheScreen();
      set.mockRestore();
      await press('Retour');
      expect(screen.queryByText('Note gardée.')).toBeNull();
    });
  });

  it('une note se voit à une plume, et non à la bulle des commentaires, dans les deux mises en page', async () => {
    const drawing = (name: 'pen' | 'note') => JSON.stringify(ICON_SHAPES[name][0]);
    const countIcons = (name: 'pen' | 'note') =>
      JSON.stringify(screen.toJSON()).split(drawing(name).slice(1, -1)).length - 1;
    const marks: BibleNotes['marks'] = [
      {
        ...{ bible: 'fillion', book: 'jn', chapter: 2 },
        ...{ id: 'n-1', kind: 'note', verses: [5], text: 'ma note', at: 1 },
      },
    ];
    await openBible('/bible?livre=jn&chapitre=2', { marks, layout: 'lines' });
    expect([countIcons('pen'), countIcons('note')]).toEqual([1, 0]);
    await openBible('/bible?livre=jn&chapitre=2', { marks, layout: 'flow' });
    // Le téléphone de l'essai ne mesure pas les lignes d'un alinéa : on lui donne la hauteur de la première.
    const [text] = screen.getAllByText(/Verset 5 de jn 2, fillion/);
    await fireEvent(text!, 'textLayout', { nativeEvent: { lines: [{ text: '', y: 0 }] } });
    expect([countIcons('pen'), countIcons('note')]).toEqual([1, 0]);
  });

  it('au-delà de la réserve, une marque de plus est refusée et le dit ; aucune ancienne ne part', async () => {
    const marks: BibleNotes['marks'] = Array.from({ length: MAX_MARKS }, (_, index) => ({
      ...{ bible: 'fillion', book: 'ps', chapter: index + 1 },
      ...{ id: `b-${index}`, kind: 'bookmark', at: 1 },
    }));
    await openBible('/bible?livre=jn&chapitre=2', { marks });
    await press('Signet sur ce chapitre');
    expect(button('Signet sur ce chapitre')).not.toBeSelected();
    expect(screen.getByText(/^Vous avez déjà 3\s000 marques\. Ôtez-en une/)).toBeOnTheScreen();
    expect(readNotes()?.marks).toEqual(marks);
    // Une note ne se commence pas : elle se perdrait.
    await userEvent.setup().press(queryVerse('fillion', 'jn', 2, 5)!);
    await press('Note');
    expect(screen.queryByLabelText('Ma note')).toBeNull();
  });

  it('un signet se pose et s’ôte d’un appui', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await press('Signet sur ce chapitre');
    expect(button('Signet sur ce chapitre')).toBeSelected();
    expect(readNotes()?.marks).toMatchObject([{ kind: 'bookmark', book: 'jn', chapter: 2 }]);
    await press('Signet sur ce chapitre');
    expect(button('Signet sur ce chapitre')).not.toBeSelected();
    expect(readNotes()?.marks).toEqual([]);
  });

  it('partager envoie le texte, la référence, la Bible et la mention de sa licence', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
    await openBible('/bible?livre=jn&chapitre=2&version=crampon');
    await userEvent.setup().press(queryVerse('crampon', 'jn', 2, 5)!);
    await userEvent.setup().press(queryVerse('crampon', 'jn', 2, 7)!);
    await press('Partager');
    // La feuille montre l'image ; le texte seul reste à un appui.
    await press('Envoyer le texte');
    expect(share.mock.calls).toEqual([
      [
        {
          message: `« ${writeVerse('crampon', 'jn', 2, 5)} […] ${writeVerse('crampon', 'jn', 2, 7)} »
Saint Jean 2, 5 et 7 (Bible Crampon)
Mention de fantaisie, CC BY-SA 4.0`,
        },
      ],
    ]);
  });
});

describe('commentaires', () => {
  const ON_FIRST_VERSES = 'Versets 1 à 3 : 2 citations des Pères';
  const ON_FOURTH_VERSE = 'Verset 4 : une citation des Pères';
  const header = (name: string) => screen.getByRole('header', named(name));
  /** Commentateur que le téléphone retient ; sans rien : celui du départ, Fillion. */
  const readKeptCommentator = () =>
    (JSON.parse(preferences.get(DIARY_KEY) ?? '{}') as Partial<Diary>).commentator;
  beforeEach(() => {
    mockLibrary.state = deliver(commented);
    jest.spyOn(console, 'error');
  });
  // React ne fait que prévenir quand deux blocs de la feuille se confondent ; la personne, elle, en verrait un en double.
  afterEach(() => {
    expect(console.error).not.toHaveBeenCalled();
    jest.mocked(console.error).mockRestore();
  });

  it('dans un évangile, l’icône ouvre tout de suite les Pères : la référence, les versets, une carte par citation', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    // Le réglage de départ est Fillion : l'évangile montre quand même les Pères.
    expect(EMPTY_DIARY.commentator).toBe('fillion');
    await press(ON_FIRST_VERSES);
    expect(header('Saint Jean 2, 1-3')).toBeOnTheScreen();
    expect(
      screen.getByText(named('La Chaîne d’or commente ensemble les versets 1 à 3 : 2 citations.').name),
    ).toBeOnTheScreen();
    expect(header('Père Aîné')).toBeOnTheScreen();
    expect(screen.getByText('Livre inventé')).toBeOnTheScreen();
    expect(screen.getByText('Première parole inventée.')).toBeOnTheScreen();
    expect(header('Père Cadet')).toBeOnTheScreen();
    expect(screen.getByText('Seconde parole inventée.')).toBeOnTheScreen();
    // Un alinéa que le livre ne signe pas reste, sans nom.
    expect(screen.getByText(/Mots inventés du verset/)).toBeOnTheScreen();
    expect(screen.queryByText('Explication inventée, du début.')).toBeNull();
  });

  it('le passage commenté d’après, puis celui d’avant, sans fermer', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await press(ON_FIRST_VERSES);
    expect(queryButton('Commentaire d’avant, verset 1')).toBeNull();
    await press('Commentaire d’après, verset 4');
    expect(header('Saint Jean 2, 4')).toBeOnTheScreen();
    expect(screen.getByText('Parole inventée, seule.')).toBeOnTheScreen();
    expect(screen.queryByText('Première parole inventée.')).toBeNull();
    // À la fin de la lecture, les mêmes voisins.
    await press('Verset 1');
    expect(header('Saint Jean 2, 1-3')).toBeOnTheScreen();
  });

  it('un autre commentateur se choisit dans la feuille, pour cette fois', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await press(ON_FIRST_VERSES);
    await choose('Commentaire : Fillion');
    expect(readKeptCommentator()).toBeUndefined();
    expect(header('Saint Jean 2, 1-9')).toBeOnTheScreen();
    expect(screen.getByText('Explication inventée, du début.')).toBeOnTheScreen();
    await press('Commentaire d’après, verset 10');
    expect(screen.getByText('Explication inventée, de la fin.')).toBeOnTheScreen();
    await press('Fermer');
    await wait(1000);
    await press(ON_FOURTH_VERSE);
    expect(screen.getByText('Parole inventée, seule.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', named('Commentaire : Les Pères'))).toBeChecked();
  });

  it('un verset au milieu d’un passage mène au passage entier', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await userEvent.setup().press(queryVerse('fillion', 'jn', 2, 2)!);
    await press('Commentaire');
    expect(header('Saint Jean 2, 1-3')).toBeOnTheScreen();
    expect(header('Père Aîné')).toBeOnTheScreen();
  });

  it('un long passage : les premières cartes d’abord, puis toutes ; les versets, à la demande', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await press('Versets 5 à 25 : 20 citations des Pères');
    const countCards = () => screen.getAllByText(/^Citation inventée \d+\.$/).length;
    expect(countCards()).toBeLessThan(LONG_PASSAGE.length);
    // Un paquet par rendu : chacun attend que le précédent soit dessiné.
    for (let stage = 0; stage < LONG_PASSAGE.length; stage += 1) await wait(100);
    expect(countCards()).toBe(LONG_PASSAGE.length);
    await press('Lire les 21 versets');
    expect(queryButton('Lire les 21 versets')).toBeNull();
  });

  it('un verset par ligne : l’icône est à côté du verset, pas dans sa touche', async () => {
    await openBible('/bible?livre=jn&chapitre=2', { layout: 'lines' });
    const line = button(`Verset 3 : ${writeVerse('fillion', 'jn', 2, 3)}`);
    expect(within(line).queryByRole('button', named(ON_FIRST_VERSES))).toBeNull();
    await press(ON_FIRST_VERSES);
    expect(header('Saint Jean 2, 1-3')).toBeOnTheScreen();
    expect(queryButton('Surligner en or')).toBeNull();
  });

  it('hors des évangiles, l’icône ouvre le commentateur choisi, et la feuille retient un autre choix', async () => {
    await openBible('/bible?psaume=109');
    await press('Commentaire des versets 1 à 4');
    expect(header('Psaume 109, 1-4')).toBeOnTheScreen();
    expect(screen.getByText('Explication inventée du psaume.')).toBeOnTheScreen();
    expect(screen.queryByRole('radio', named('Commentaire : Les Pères'))).toBeNull();
    await choose('Commentaire : Crampon');
    expect(readKeptCommentator()).toBe('crampon');
    await press('Fermer');
    await wait(1000);
    expect(button('Commentaire du verset 2')).toBeOnTheScreen();
    expect(screen.getByText('Sommaire inventé du psaume.')).toBeOnTheScreen();
  });

  it('sans les Pères, un évangile montre le commentateur choisi', async () => {
    mockLibrary.state = deliver(commentedWithoutFathers);
    await openBible('/bible?livre=jn&chapitre=2');
    await press('Commentaire des versets 1 à 9');
    expect(screen.getByText('Explication inventée, du début.')).toBeOnTheScreen();
  });

  it('le lien sous le titre ouvre l’introduction du réglage ; la feuille, celle du commentateur montré', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await press('Introduction');
    expect(screen.getByText('Introduction inventée de Fillion.')).toBeOnTheScreen();
    await press('Retour');
    await press(ON_FIRST_VERSES);
    await userEvent.setup().press(screen.getByText('Introduction du livre'));
    expect(screen.getByText('Introduction inventée des Pères.')).toBeOnTheScreen();
  });

  it('la feuille de lecture ôte et remet les icônes', async () => {
    await openBible('/bible?livre=jn&chapitre=2');
    await press('Options de lecture');
    await choose('Les Pères. Sur les quatre Évangiles : la Chaîne d’or, réunie par saint Thomas');
    expect(queryButton(ON_FIRST_VERSES)).toBeNull();
    // Le lien vers l'introduction ne dépend pas des icônes.
    expect(screen.getByText('Introduction', { includeHiddenElements: true })).toBeOnTheScreen();
    await choose('Les Pères. Sur les quatre Évangiles : la Chaîne d’or, réunie par saint Thomas');
    await press('Fermer');
    await wait(1000);
    expect(button(ON_FIRST_VERSES)).toBeOnTheScreen();
  });

  it('ôter puis remettre les icônes dans un évangile garde le commentateur choisi ailleurs', async () => {
    const FATHERS = 'Les Pères. Sur les quatre Évangiles : la Chaîne d’or, réunie par saint Thomas';
    const CRAMPON = 'Crampon. Verset par verset, d’après l’hébreu et le grec, 1894';
    await openBible('/bible?psaume=109');
    await press('Options de lecture');
    await choose(CRAMPON);
    await openApp('/bible?livre=jn&chapitre=2');
    await press('Options de lecture');
    await choose(FATHERS);
    expect(screen.getByRole('radio', named(FATHERS))).not.toBeChecked();
    await choose(FATHERS);
    expect(readKeptCommentator()).toBe('crampon');
    await openApp('/bible?psaume=109');
    expect(button('Commentaire du verset 2')).toBeOnTheScreen();
    // Hors des évangiles, retoucher le commentateur choisi cache aussi les icônes, sans l'oublier.
    await press('Options de lecture');
    await choose(CRAMPON);
    expect(readKeptCommentator()).toBe('crampon');
    await press('Fermer');
    await wait(1000);
    expect(queryButton('Commentaire du verset 2')).toBeNull();
  });

  it('un psaume aux numéros de l’hébreu montre le commentaire du même psaume, et son sommaire', async () => {
    await openBible('/bible?livre=ps&chapitre=110&version=crampon');
    await press('Commentaire des versets 1 à 4');
    expect(header('Psaume 110, 1-4')).toBeOnTheScreen();
    expect(screen.getByText('Explication inventée du psaume.')).toBeOnTheScreen();
    await choose('Commentaire : Crampon');
    await press('Fermer');
    await wait(1000);
    expect(button('Commentaire du verset 2')).toBeOnTheScreen();
    expect(screen.getByText('Sommaire inventé du psaume.')).toBeOnTheScreen();
  });

  it('le psaume 109 de l’hébreu n’a rien du psaume 109 de la Vulgate', async () => {
    await openBible('/bible?livre=ps&chapitre=109&version=crampon');
    expect(queryButton('Commentaire des versets 1 à 4')).toBeNull();
    expect(button('Commentaire des versets 1 à 5')).toBeOnTheScreen();
    await press('Commentaire des versets 1 à 5');
    expect(screen.getByText('Explication inventée du psaume d’avant.')).toBeOnTheScreen();
  });

  it('un psaume que l’hébreu coupe autrement : ni icône, ni « Commentaire », mais l’introduction', async () => {
    await openBible('/bible?livre=ps&chapitre=147&version=crampon');
    expect(screen.queryByRole('button', { name: /^Commentaire/ })).toBeNull();
    expect(screen.getByText('Introduction')).toBeOnTheScreen();
    await userEvent
      .setup()
      .press(screen.getByRole('button', named(`Verset 2 : ${writeVerse('crampon', 'ps', 147, 2)}`)));
    expect(button('Copier')).toBeOnTheScreen();
    expect(queryButton('Commentaire')).toBeNull();
  });

  it('avec des commentaires aussi, la seconde version s’ôte et « Mes versets » s’ouvre', async () => {
    await openBible('/bible?livre=jn&chapitre=2', { second: 'vulgate' });
    await press('Fillion et Vulgate, changer de version');
    await choose('Seconde version : Aucune');
    expectChapter('Saint Jean 2', 'Fillion');
    await press('Options de lecture');
    await press('Mes versets');
    expect(screen).toHavePathname('/bible/versets');
  });
});

describe('mes versets', () => {
  const place = { bible: 'crampon', book: 'ps', chapter: 110 } as const;
  const marks: BibleNotes['marks'] = [
    { ...place, id: 'n-1', kind: 'note', verses: [3], text: 'ma note', at: 30 },
    { bible: 'tours', book: 'jn', chapter: 2, id: 'b-1', kind: 'bookmark', at: 20 },
    {
      bible: 'fillion',
      book: 'jn',
      chapter: 2,
      id: 'h-1',
      kind: 'highlight',
      verse: 4,
      color: 'gold',
      at: 10,
    },
  ];

  it('se listent, se trient par genre, et s’ouvrent dans la Bible où ils ont été posés', async () => {
    await openBible('/bible/versets', { bible: 'fillion', marks });
    expect(screen.getByText('ma note')).toBeOnTheScreen();
    expect(screen.getByText('Saint Jean 2, 4')).toBeOnTheScreen();
    expect(screen.getByText('Chapitre entier')).toBeOnTheScreen();
    await choose('Montrer : Notes');
    expect(screen.queryByText('Chapitre entier')).toBeNull();
    await userEvent.setup().press(screen.getByText('Psaume 110, 3'));
    expectChapter('Psaume 110', 'Crampon');
    expect(readNotes()?.bible).toBe('fillion');
  });

  it('ceux d’une Bible absente ne disparaissent pas sans un mot, et reviennent avec elle', async () => {
    mockLibrary.state = deliver(cramponOnly);
    await openBible('/bible/versets', { marks });
    expect(screen.getByText('2 marques sont dans des Bibles qui ne sont pas ouvertes.')).toBeOnTheScreen();
    expect(readNotes()?.marks).toHaveLength(3);
    await becomes(deliver(fantasy));
    expect(screen.getByText('Saint Jean 2, 4')).toBeOnTheScreen();
    expect(screen.queryByText(/qui ne sont pas ouvertes/)).toBeNull();
  });
});

describe('chercher', () => {
  const type = (text: string) =>
    userEvent.setup().type(screen.getByLabelText('Chercher dans la Bible'), text);
  /** Lecture d'un livre entier, pour y chercher. */
  const readsBook = (sql: string) => sql.includes('group_concat');
  /** Chaque livre prend dix millisecondes à lire : une tranche n'en lit qu'un. */
  const slowDown = () => {
    const read = fantasy.rows.all.bind(fantasy.rows);
    return jest.spyOn(fantasy.rows, 'all').mockImplementation((sql, ...parameters) => {
      if (readsBook(sql)) jest.setSystemTime(Date.now() + 10);
      return read(sql, ...parameters);
    });
  };
  const countBooks = (all: jest.SpyInstance) =>
    all.mock.calls.filter(([sql]) => readsBook(String(sql))).length;
  /** Le téléphone n'est libre que quand le test le dit, le temps d'une tranche à la fois. */
  const holdFreeTime = () => {
    const waiting: (() => void)[] = [];
    let given = 0;
    const phone = {
      requestIdleCallback: (run: () => void) => waiting.push(run),
      cancelIdleCallback: (handle: number) => void (waiting[handle - 1] = () => undefined),
    };
    Object.assign(globalThis, phone);
    /** @param slices Tranches données ; sans lui, toutes celles qui se demandent. */
    return (slices = Infinity) =>
      act(async () => {
        for (let count = 0; count < slices && given < waiting.length; count += 1) waiting[given++]?.();
      });
  };
  // L'écran se ferme après : il lui faut encore de quoi renoncer à ce qu'il attend.
  afterEach(() => void Reflect.deleteProperty(globalThis, 'requestIdleCallback'));

  it('une référence tapée s’ouvre au verset, dans la Bible qu’on lit', async () => {
    await openBible('/bible/recherche', { bible: 'tours' });
    await type('Jn 3, 16');
    await wait(0);
    await press('Ouvrir Saint Jean 3, 16');
    expectChapter('Saint Jean 3', 'Tours');
  });

  it('une référence que cette Bible n’a pas le dit, sans chercher de mots', async () => {
    await openBible('/bible/recherche');
    await type('Jl 4');
    await wait(1000);
    expect(screen.getByText('Ce passage n’est pas dans la Bible Fillion.')).toBeOnTheScreen();
    expect(screen.queryByText(/Aucun verset/)).toBeNull();
  });

  it('des mots : chaque verset trouvé, son compte, et la page au verset', async () => {
    await openBible('/bible/recherche');
    await type('coeur');
    expect(screen.getByText('Recherche…')).toBeOnTheScreen();
    await wait(2000);
    expect(screen.getByText('2 versets (Fillion)')).toBeOnTheScreen();
    expect(screen.getByText('Genèse 1, 2')).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByText('Apocalypse 2, 3'));
    expectChapter('Apocalypse 2', 'Fillion');
  });

  it('un mot de plus abandonne la recherche d’avant, qui ne répond plus ; aucun livre ne se lit deux fois', async () => {
    const giveFreeTime = holdFreeTime();
    const all = slowDown();
    await openBible('/bible/recherche');
    await type('coeur');
    await wait(100);
    await giveFreeTime(4);
    expect(countBooks(all)).toBeGreaterThan(0);
    expect(countBooks(all)).toBeLessThan(fantasy.books.length);
    await type('x');
    await wait(100);
    await giveFreeTime();
    expect(screen.getByText('Aucun verset (Fillion)')).toBeOnTheScreen();
    expect(screen.queryByText('Genèse 1, 2')).toBeNull();
    expect(countBooks(all)).toBe(fantasy.books.length);
  });

  it('prête avant le premier mot, la Bible répond dès la dernière lettre', async () => {
    await openBible('/bible/recherche');
    await wait(2000);
    const all = slowDown();
    await type('coeur');
    await wait(100);
    expect(screen.getByText('2 versets (Fillion)')).toBeOnTheScreen();
    expect(countBooks(all)).toBe(0);
  });

  it('quitter la page abandonne la lecture de la Bible', async () => {
    const giveFreeTime = holdFreeTime();
    await openBible('/bible');
    const all = slowDown();
    await press('Chercher dans la Bible');
    await type('verset');
    await wait(100);
    await giveFreeTime(4);
    const read = countBooks(all);
    expect(read).toBeGreaterThan(0);
    expect(read).toBeLessThan(fantasy.books.length);
    await press('Retour');
    await giveFreeTime();
    expect(countBooks(all)).toBe(read);
  });

  it('une panne se dit ; ce qui était trouvé reste', async () => {
    await openBible('/bible/recherche');
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const read = fantasy.rows.all.bind(fantasy.rows);
    jest.spyOn(fantasy.rows, 'all').mockImplementation((sql, ...parameters) => {
      if (readsBook(sql) && parameters[1] === 'ap') throw new Error('page abîmée');
      return read(sql, ...parameters);
    });
    await type('coeur');
    await wait(2000);
    expect(screen.getByText('La recherche n’a pas pu finir.')).toBeOnTheScreen();
    expect(screen.getByText('Genèse 1, 2')).toBeOnTheScreen();
  });

  it('avant de taper, chaque passage proposé s’ouvre au bon psaume', async () => {
    await openBible('/bible/recherche', { bible: 'crampon' });
    await userEvent.setup().press(screen.getByText('Miserere'));
    expectChapter('Psaume 51', 'Crampon');
  });
});

describe('sans les Bibles', () => {
  const TITLE = 'Les Bibles s’installent sur votre téléphone.';

  it('pendant l’installation : le psautier latin se lit, puis la Bible demandée arrive d’elle-même', async () => {
    mockLibrary.state = INSTALLING;
    await openBible('/bible?livre=jn&chapitre=2');
    // Une bibliothèque déjà là s'ouvre plus vite : rien ne passe à l'écran pour rien.
    expect(screen.queryByText(TITLE)).toBeNull();
    await wait(500);
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    await becomes({ status: 'installing', receivedBytes: 5_000_000, totalBytes: 20_000_000 });
    expect(screen.getByText(/^25\s%$/)).toBeOnTheScreen();
    expectChapter('Psaume 1', 'Psautier latin');
    expectLatinPsalm();
    expect(readNotes()?.place ?? null).toBeNull();
    await becomes(deliver(fantasy));
    expectChapter('Saint Jean 2', 'Fillion');
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('l’adresse d’un psaume ouvre ce psaume en latin', async () => {
    mockLibrary.state = NOT_SHIPPED;
    await openBible('/bible?psaume=109&verset=1');
    expectChapter('Psaume 109', 'Psautier latin');
    expectLatinPsalm();
  });

  it('une app construite sans bibliothèque ne montre ni attente ni échec', async () => {
    mockLibrary.state = NOT_SHIPPED;
    await openBible('/bible');
    await wait(1000);
    expect(screen.queryByText(/Les Bibles/)).toBeNull();
    expect(queryButton('Réessayer')).toBeNull();
    await press('Psautier latin, changer de version');
    expect(screen.getAllByRole('radio')).toHaveLength(1);
  });

  it.each([
    ['damaged', 'Les Bibles n’ont pas pu être installées.'],
    ['no-space', 'Il manque de la place pour installer les Bibles.'],
  ] as const)(
    'en échec (%s) : la page le dit, propose de réessayer, et reste lisible',
    async (reason, title) => {
      mockLibrary.state = { status: 'failed', reason, detail: 'MD5' };
      await openBible('/bible?psaume=109');
      expect(screen.getByText(title)).toBeOnTheScreen();
      expectLatinPsalm();
      await press('Réessayer');
      expect(mockLibrary.retry).toHaveBeenCalledTimes(1);
    },
  );

  it('les marques du psautier latin se posent et restent quand les Bibles arrivent', async () => {
    mockLibrary.state = NOT_SHIPPED;
    await openBible('/bible?psaume=109');
    await userEvent.setup().press(screen.getByRole('button', { name: /^Verset 2 : / }));
    await press('Surligner en azur');
    await becomes(deliver(fantasy));
    expectChapter('Psaume 109', 'Fillion');
    const text = writeVerse('fillion', 'ps', 109, 2);
    expect(button(`Verset 2, surligné en azur : ${text}`)).toBeOnTheScreen();
    expect(readNotes()?.marks).toMatchObject([
      { kind: 'highlight', bible: 'psalter', chapter: 109, verse: 2, color: 'azure' },
    ]);
  });
});
