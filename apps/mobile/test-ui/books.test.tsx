// Les livres de la bibliothèque : la liste, la table, la lecture, la place gardée. Le livre est inventé : le dépôt est public.
import { act, cleanup, fireEvent, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { AccessibilityInfo, AppState, Linking, ScrollView, StyleSheet } from 'react-native';
import type { LibraryState } from '../src/library/library-types';
import { loadBookPlace, saveBookPlace } from '../src/preferences/book-place';
import { readBookDocument } from '../test/books/fantasy-book';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const mockActivate = jest.fn();
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: async (tag: string) => void mockActivate(tag),
  deactivateKeepAwake: async () => undefined,
}));

/** Base des livres du téléphone, que le test fait avancer. Le reste du module est le vrai code. */
const mockLibrary = {
  state: { status: 'installing', receivedBytes: 0, totalBytes: null } as LibraryState,
  listeners: new Set<() => void>(),
  retry: jest.fn(),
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
    const { retry } = mockLibrary;
    return createElement(actual.LibraryValueProvider, { base: 'books', state, retry, children });
  }
  return { ...actual, LibraryProvider };
});

const INSTALLING = mockLibrary.state;
const READY: LibraryState = {
  status: 'ready',
  library: {
    ...{ bibles: [], books: [], readChapter: () => [], readDocument: readBookDocument, rosary: null },
    ...{ rows: { all: () => [] }, close: () => undefined },
  },
};

beforeEach(() => {
  takeReadyPhone();
  mockLibrary.state = READY;
  mockLibrary.retry.mockClear();
});
afterEach(() => jest.restoreAllMocks());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const place = () => loadBookPlace(preferences, 'bateau');

/** L'app passe derrière une autre : prévient les écrans qui écoutent encore. */
function leaveApp(listeners: jest.SpiedFunction<typeof AppState.addEventListener>): void {
  listeners.mock.calls.forEach(([event, listener], index) => {
    const { remove } = listeners.mock.results[index]?.value as { readonly remove: jest.Mock };
    if (event === 'change' && remove.mock.calls.length === 0) listener('background');
  });
}

/** Jest ne mesure aucune vue : trois lignes de 100, 400 et 100, sous un titre de 50. */
async function layOutLines() {
  const lines = screen.getByTestId('book-lines');
  await fireEvent(lines, 'layout', { nativeEvent: { layout: { y: 50, height: 600 } } });
  const tops = [0, 100, 500];
  for (const [index, y] of tops.entries()) {
    const line = screen.getByTestId(`book-line-${index}`);
    const height = (tops[index + 1] ?? 600) - y;
    await fireEvent(line, 'layout', { nativeEvent: { layout: { y, height } } });
  }
}
async function scrollTo(y: number, end: 'momentumScrollEnd' | 'scrollEndDrag' = 'momentumScrollEnd') {
  const page = screen.getByTestId('book-page');
  const event = { nativeEvent: { contentOffset: { x: 0, y } } };
  await fireEvent(page, 'scroll', event);
  await fireEvent(page, end, event);
}

describe('la liste', () => {
  it('Découvrir mène aux livres, même sans l’étagère de l’app d’essai', async () => {
    await openApp('/decouvrir');
    await press('Livres');
    expect(screen).toHavePathname('/livres');
    expect(screen.queryByText('Les livres ne sont pas dans cette version de l’app.')).toBeNull();
  });

  it('dit le titre, l’auteur et le traducteur ; un appui ouvre la table', async () => {
    await openApp('/livres');
    expect(screen.getByText('Un marin, traduit par Une passagère')).toBeOnTheScreen();
    await press(/^Le Bateau/);
    expect(screen).toHavePathname('/livre/bateau');
  });
});

describe('la table', () => {
  it('montre le livre et ses parties ; la première est ouverte, un chapitre s’ouvre', async () => {
    await openApp('/livre/bateau');
    expect(screen.getByRole('header', { name: 'Le Bateau' })).toBeOnTheScreen();
    expect(screen.getByText('Traduit par Une passagère')).toBeOnTheScreen();
    expect(button('Partie une, De la mer.')).toBeExpanded();
    expect(button('Partie deux, De l’île.')).toBeCollapsed();
    expect(screen.queryByText(/^Vous en êtes là/)).toBeNull();
    await press('Partie deux, De l’île.');
    // Ce qui ouvre une partie sans numéro garde son titre seul.
    expect(button('Appel à la terre.')).toBeOnTheScreen();
    await press('Chapitre II, Du vent.');
    expect(screen).toHavePathname('/livre/bateau/1.2');
  });

  it('un livre jamais ouvert se commence', async () => {
    await openApp('/livre/bateau');
    await press('Commencer la lecture');
    expect(screen).toHavePathname('/livre/bateau/1.1');
  });

  it('un livre laissé en route se reprend ; sa partie est ouverte et le chapitre marqué', async () => {
    saveBookPlace(preferences, 'bateau', { chapter: '2.1', line: 0, part: 0 });
    await openApp('/livre/bateau');
    expect(button('Partie deux, De l’île.')).toBeExpanded();
    expect(button('Chapitre I, Du sable. Vous en êtes là')).toBeOnTheScreen();
    await press('Reprendre la lecture, Partie deux, chapitre I');
    expect(screen).toHavePathname('/livre/bateau/2.1');
  });

  it('« Retour » du chapitre y ramène, et la table suit la lecture', async () => {
    await openApp('/livre/bateau');
    await press('Commencer la lecture');
    await press(/^Du vent\./);
    await press('Retour');
    expect(screen).toHavePathname('/livre/bateau');
    expect(button('Reprendre la lecture, Partie une, chapitre II')).toBeOnTheScreen();
  });
});

describe('la lecture', () => {
  it('montre le texte entier, sans ses marques', async () => {
    await openApp('/livre/bateau/1.1');
    expect(screen.getByRole('header', { name: 'Partie une, chapitre I' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Qu’il faut ramer.' })).toBeOnTheScreen();
    for (const text of ['1. Le bateau est petit.', 'La mer est grande.', '2. Il avance.']) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
  });

  it('ce qui ouvre une partie sans numéro ne dit pas deux fois son titre', async () => {
    await openApp('/livre/bateau/2.0');
    expect(screen.getByRole('header', { name: 'Partie deux' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Appel à la terre.' })).toBeOnTheScreen();
  });

  it('un titre long comme un résumé se lit en petit, et reste un titre', async () => {
    const long = `Où l’on voit ${'la mer et encore '.repeat(12)}le vent`;
    const readDocument = (name: string): unknown => {
      const document = readBookDocument(name);
      return name === 'book/bateau'
        ? JSON.parse(JSON.stringify(document).replace('Du vent.', long))
        : document;
    };
    if (READY.status !== 'ready') throw new Error('Bibliothèque absente.');
    mockLibrary.state = { ...READY, library: { ...READY.library, readDocument } };
    await openApp('/livre/bateau/1.1');
    const size = (name: string) =>
      StyleSheet.flatten(screen.getByRole('header', { name }).props.style).fontSize;
    const usual = size('Qu’il faut ramer.');
    await press('Partie une, chapitre II Chapitre suivant');
    expect(size(long)).toBeLessThan(usual);
  });

  it('le chapitre suivant passe d’une partie à l’autre, et le dernier n’en a pas', async () => {
    await openApp('/livre/bateau/1.2');
    expect(button('Qu’il faut ramer. Chapitre précédent')).toBeOnTheScreen();
    await press('Appel à la terre. Chapitre suivant');
    expect(screen).toHavePathname('/livre/bateau/2.0');
    await press('Du sable. Chapitre suivant');
    expect(screen.queryByRole('button', { name: /Chapitre suivant$/ })).toBeNull();
  });

  it('garde la ligne en haut de l’écran, et la part déjà passée', async () => {
    await openApp('/livre/bateau/1.1');
    expect(place()).toEqual({ chapter: '1.1', line: 0, part: 0 });
    await layOutLines();
    await scrollTo(250);
    expect(place()).toEqual({ chapter: '1.1', line: 1, part: 0.25 });
    // Le doigt s'arrête avant de se lever : la page ne glisse pas.
    await scrollTo(350, 'scrollEndDrag');
    expect(place()).toEqual({ chapter: '1.1', line: 1, part: 0.5 });
  });

  it('le chapitre suivant s’ouvre à son début, et le lecteur d’écran le nomme', async () => {
    const announceSpy = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    await openApp('/livre/bateau/1.1');
    await layOutLines();
    await scrollTo(250);
    await press('Du vent. Chapitre suivant');
    expect(place()).toEqual({ chapter: '1.2', line: 0, part: 0 });
    expect(announceSpy.mock.calls.map(([sentence]) => sentence)).toEqual(['Partie une, chapitre II']);
  });

  it('l’écran reste allumé, sauf si le réglage le refuse', async () => {
    await openApp('/livre/bateau/1.1');
    expect(mockActivate).toHaveBeenCalledTimes(1);
    await cleanup();
    preferences.set('settings.v1', '{"keepAwake":false}');
    await openApp('/livre/bateau/1.1');
    expect(mockActivate).toHaveBeenCalledTimes(1);
  });

  it('garde aussi la place quand l’app passe derrière, page encore en mouvement', async () => {
    const listeners = jest.spyOn(AppState, 'addEventListener');
    await openApp('/livre/bateau/1.1');
    await layOutLines();
    await fireEvent(screen.getByTestId('book-page'), 'scroll', {
      nativeEvent: { contentOffset: { x: 0, y: 250 } },
    });
    expect(place()).toMatchObject({ line: 0 });
    leaveApp(listeners);
    expect(place()).toEqual({ chapter: '1.1', line: 1, part: 0.25 });
  });

  it('un chapitre resté ouvert sous un autre ne prend pas sa place ; il la reprend quand on y revient', async () => {
    const listeners = jest.spyOn(AppState, 'addEventListener');
    await openApp('/livre/bateau/1.1');
    await layOutLines();
    await scrollTo(250);
    const covered = screen.getByTestId('book-page');
    await act(async () => router.push('/livre/bateau/1.2'));
    leaveApp(listeners);
    // iOS envoie une fin de défilement à la page qu'une autre recouvre.
    await fireEvent(covered, 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: 0, y: 250 } } });
    expect(place()).toEqual({ chapter: '1.2', line: 0, part: 0 });
    await act(async () => router.back());
    expect(place()).toEqual({ chapter: '1.1', line: 1, part: 0.25 });
  });

  it('fermée puis rouverte, l’app remet la même ligne en haut', async () => {
    await openApp('/livre/bateau/1.1');
    await layOutLines();
    await scrollTo(250);
    await cleanup();
    await openApp('/livre/bateau');
    await press('Reprendre la lecture, Partie une, chapitre I');
    const { scrollTo: move } = ScrollView.prototype as unknown as { readonly scrollTo: jest.Mock };
    move.mockClear();
    await layOutLines();
    expect(move.mock.calls).toEqual([[{ y: 250, animated: false }]]);
  });

  it('une place au-delà du texte ouvre le chapitre à son début', async () => {
    saveBookPlace(preferences, 'bateau', { chapter: '1.1', line: 40, part: 0 });
    await openApp('/livre/bateau/1.1');
    expect(place()).toEqual({ chapter: '1.1', line: 0, part: 0 });
  });

  it('« Reprendre là où j’étais » sur « Non » ne garde rien', async () => {
    preferences.set('settings.v1', '{"resumeReading":false}');
    await openApp('/livre/bateau/1.1');
    await layOutLines();
    await scrollTo(250);
    expect(preferences.get('book-places.v1')).toBeNull();
  });

  it('la taille du texte se règle sans quitter la page', async () => {
    await openApp('/livre/bateau/1.1');
    await press('Réglages de lecture');
    expect(screen.getByRole('header', { name: 'Réglages' })).toBeOnTheScreen();
    expect(screen.getAllByRole('radio', { name: /^Taille du texte : / }).length).toBeGreaterThan(2);
    // Ceux de la messe et de l'office n'ont rien à changer ici.
    expect(screen.queryByText('Rubriques')).toBeNull();
  });
});

describe('ce qui manque se dit', () => {
  it.each([
    ['/livre/autre', 'Ce livre n’est pas dans cette version de l’app.'],
    ['/livre/autre/1.1', 'Ce livre n’est pas dans cette version de l’app.'],
    ['/livre/autre/a-propos', 'Ce livre n’est pas dans cette version de l’app.'],
    ['/livre/bateau/9.9', 'Ce chapitre n’est pas dans ce livre.'],
  ])('%s', async (url, words) => {
    await openApp(url);
    expect(screen.getByText(words)).toBeOnTheScreen();
    expect(button('Retour')).toBeOnTheScreen();
    expect(preferences.get('book-places.v1')).toBeNull();
  });
});

it('pendant l’installation, un livre n’est pas dit absent ; il s’ouvre ensuite de lui-même', async () => {
  mockLibrary.state = INSTALLING;
  await openApp('/livre/bateau');
  expect(screen.getByText('Les livres s’installent sur votre téléphone.')).toBeOnTheScreen();
  expect(screen.queryByText(/n’est pas dans/)).toBeNull();
  await act(async () => {
    mockLibrary.state = READY;
    for (const notify of mockLibrary.listeners) notify();
  });
  expect(screen.getByRole('header', { name: 'Le Bateau' })).toBeOnTheScreen();
});

describe('installation arrêtée : elle ne passe pas pour un livre absent', () => {
  const STOPPED = { status: 'failed', detail: 'Échec : no-space' } as const;

  it.each([
    ['/livres', 'no-space', 'Il manque de la place pour installer les livres.'],
    ['/livre/bateau', 'no-space', 'Il manque de la place pour installer les livres.'],
    ['/livre/bateau/1.1', 'damaged', 'Les livres n’ont pas pu être installés.'],
  ] as const)('%s, %s', async (url, reason, words) => {
    mockLibrary.state = { ...STOPPED, reason, missingMegabytes: 12 };
    await openApp(url);
    expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.queryByText(/dans cette version de l’app/)).toBeNull();
    await press('Réessayer');
    expect(mockLibrary.retry).toHaveBeenCalledTimes(1);
  });

  it('une app construite sans livres le dit simplement', async () => {
    const detail = "L'app a été construite sans bibliothèque (livres.db).";
    mockLibrary.state = { ...STOPPED, reason: 'unreadable', detail };
    await openApp('/livres');
    expect(screen.getByText('Les livres ne sont pas dans cette version de l’app.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
  });
});

it('« À propos de ce livre » dit l’édition, la licence, ce qui reste à vérifier, ce qui manque et les fautes corrigées', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await openApp('/livre/bateau');
  await press(/^À propos de ce livre/);
  expect(screen).toHavePathname('/livre/bateau/a-propos');
  for (const words of [
    'Un marin, traduit par Une passagère. Le Port, 1890.',
    'Texte pris le 29 décembre 2026.',
    'Licence inventée.',
    'Reste à vérifier : Le nom du port.',
    'Les remarques de la passagère.',
    '« vant », corrigé en « vent »',
  ]) {
    expect(screen.getByText(words)).toBeOnTheScreen();
  }
  await userEvent.setup().press(screen.getByRole('link', { name: 'Ouvrir la page de la source' }));
  expect(open).toHaveBeenCalledWith('https://exemple.invalid/bateau');
});
