// La Bible à l'écran : ouvrir un passage, choisir une version ou deux, marquer, partager, chercher, avec ou sans
// bibliothèque. Les Bibles sont de fantaisie (« Verset 3 de jn 1, fillion. »), le psautier latin est le vrai.
import { act, fireEvent, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { ScrollView, Share, StyleSheet, type TextStyle } from 'react-native';
import type { Library, LibraryState } from '../src/library/library-types';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { BIBLE_NOTES_KEY, type BibleNotes } from '../src/screens/bible/bible-notes';
import { describeWash } from '../src/screens/bible/highlight-paint';
import { raiseDigits } from '../src/screens/bible/raise-digits';
import { COLORS } from '../src/theme/tokens';
import { createFantasyLibrary, describeVerse, writeVerse } from '../test/screens/bible/fantasy-bibles';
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
const SHORT_NAMES = ['Fillion', 'Crampon', 'Tours'];
const expectChapter = (chapter: string, version: string) => {
  expect(button(`${chapter}, choisir un livre et un chapitre`)).toBeOnTheScreen();
  // Une seule Bible dit son nom entier ; deux, leurs noms courts.
  const isAlone = SHORT_NAMES.includes(version);
  const name = isAlone ? `Bible ${version === 'Tours' ? 'de Tours' : version}` : version;
  expect(button(`${name}, changer de version`)).toBeOnTheScreen();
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
    await press('Bible Fillion, changer de version');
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
    await press('Bible Fillion, changer de version');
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

  it.each([
    ['light', 'rubric'],
    ['dark', 'ink'],
    ['church', 'ink'],
  ] as const)('à la suite, thème « %s » : le numéro d’un verset surligné se lit', async (theme, tone) => {
    createSettingsSession(preferences).update({ theme });
    const place = { bible: 'fillion', book: 'jn', chapter: 2 };
    await openBible('/bible?livre=jn&chapitre=2', {
      marks: [{ ...place, id: 'h-1', kind: 'highlight', verse: 5, color: 'gold', at: 1 }],
    });
    const readNumber = (verse: number) =>
      StyleSheet.flatten(
        screen.getByText(`${raiseDigits(verse)}\u00a0`, { normalizer: (text) => text }).props
          .style as TextStyle,
      );
    expect(readNumber(5)).toMatchObject({
      backgroundColor: describeWash('gold', theme),
      color: COLORS[theme][tone],
    });
    expect(readNumber(4)).toMatchObject({ color: COLORS[theme].rubric });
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
  /** Chaque lecture de la base prend dix millisecondes : une tranche de la recherche n'en fait qu'une. */
  const slowDown = () => {
    const read = fantasy.rows.all.bind(fantasy.rows);
    return jest.spyOn(fantasy.rows, 'all').mockImplementation((sql, ...parameters) => {
      if (sql.includes('LIKE')) jest.setSystemTime(Date.now() + 10);
      return read(sql, ...parameters);
    });
  };
  const countSearches = (all: jest.SpyInstance) =>
    all.mock.calls.filter(([sql]) => String(sql).includes('LIKE')).length;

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

  it('un mot de plus abandonne la recherche d’avant : elle ne lit plus rien, et ne répond plus', async () => {
    await openBible('/bible/recherche');
    const all = slowDown();
    await type('coeur');
    await wait(260);
    const before = countSearches(all);
    expect(before).toBeGreaterThan(0);
    await type('x');
    await wait(5000);
    expect(screen.getByText('Aucun verset (Fillion)')).toBeOnTheScreen();
    // Les lectures d'après portent toutes le mot nouveau.
    const words = all.mock.calls.slice(before).filter(([sql]) => String(sql).includes('LIKE'));
    expect(words.length).toBeGreaterThan(0);
    for (const [, , , , , pattern] of words) expect(String(pattern)).toMatch(/x/);
  });

  it('quitter la page abandonne la recherche', async () => {
    await openBible('/bible');
    await press('Chercher dans la Bible');
    const all = slowDown();
    await type('verset');
    await wait(260);
    expect(countSearches(all)).toBeGreaterThan(0);
    await press('Retour');
    const after = countSearches(all);
    await wait(5000);
    expect(countSearches(all)).toBe(after);
  });

  it('une panne se dit ; ce qui était trouvé reste', async () => {
    await openBible('/bible/recherche');
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const read = fantasy.rows.all.bind(fantasy.rows);
    jest.spyOn(fantasy.rows, 'all').mockImplementation((sql, ...parameters) => {
      if (sql.includes('LIKE') && parameters[1] === 'ap') throw new Error('page abîmée');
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
