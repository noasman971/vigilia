// Chapelet et bibliothèque : ses textes français s'installent, manquent, ou n'ont pas pu s'installer. On peut prier en
// latin dans tous les cas, et un chapelet commencé ne change pas en route.
import { act, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import type { Library, LibraryState, RosaryTexts } from '../src/library/library-types';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { SAMPLE_ROSARY } from '../test/devotions/rosary-sample';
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

const INSTALLING: LibraryState = { status: 'installing', receivedBytes: 0, totalBytes: null };
const FAILED: LibraryState = { status: 'failed', reason: 'damaged', detail: 'MD5' };
const deliver = (rosary: RosaryTexts | null): LibraryState => {
  const library: Library = {
    ...{ bibles: [], books: [], readChapter: () => [], readDocument: () => null, rosary },
    ...{ rows: { all: () => [] }, close: () => undefined },
  };
  return { status: 'ready', library };
};

const becomes = (state: LibraryState) =>
  act(async () => {
    mockLibrary.state = state;
    for (const listener of mockLibrary.listeners) listener();
  });

const HIDDEN = { includeHiddenElements: true };
const MERCY = '/chapelet?forme=mercy';
const press = (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));
const queryButton = (name: string) => screen.queryByRole('button', { name });
const expectCross = () => expect(queryButton('Signe de la croix')).toBeOnTheScreen();
const readPlace = () => JSON.parse(preferences.get('rosary-place.v1') ?? 'null');
const wait = (milliseconds: number) => act(async () => void jest.advanceTimersByTime(milliseconds));

beforeEach(() => {
  takeReadyPhone();
  mockLibrary.state = INSTALLING;
});

describe('pendant l’installation', () => {
  it('dit où elle en est, et laisse prier en latin tout de suite', async () => {
    await openApp('/chapelet');
    expect(screen.getByText('Les textes du chapelet s’installent.')).toBeOnTheScreen();
    await becomes({ status: 'installing', receivedBytes: 7_999_999, totalBytes: 23_000_000 });
    expect(screen.getByText('Les textes du chapelet s’installent : 34 %.')).toBeOnTheScreen();
    await becomes({ status: 'installing', receivedBytes: 0, totalBytes: 0 });
    expect(screen.getByText('Les textes du chapelet s’installent.')).toBeOnTheScreen();
    expect(queryButton('Réessayer')).toBeNull();
    expect(queryButton('Retour')).toBeOnTheScreen();
    await press('Prier en latin');
    expectCross();
    expect(screen.getByText(/In nómine Patris/, HIDDEN)).toBeOnTheScreen();
  });

  it('finie, le chapelet s’ouvre de lui-même, avec ses textes français', async () => {
    await openApp('/chapelet');
    await becomes(deliver(SAMPLE_ROSARY));
    expectCross();
    expect(screen.getByText('Texte de sign-of-the-cross.', HIDDEN)).toBeOnTheScreen();
  });

  it('un chapelet commencé en latin reste en latin jusqu’à la fin, au même grain', async () => {
    await openApp('/chapelet');
    await press('Prier en latin');
    await press('Suivant');
    await becomes(deliver(SAMPLE_ROSARY));
    expect(queryButton('Credo')).toBeOnTheScreen();
    expect(screen.queryByText('Texte de credo.', HIDDEN)).toBeNull();
    expect(readPlace()).toMatchObject({ form: 'latin', step: 1 });
    // Rouvert, il retrouve son grain et prend ses textes français.
    await screen.unmount();
    await openApp('/chapelet');
    expect(queryButton('Credo')).toBeOnTheScreen();
    expect(screen.getByText('Texte de credo.', HIDDEN)).toBeOnTheScreen();
  });
});

describe('installation manquée', () => {
  it('le dit, propose de réessayer ou de prier en latin', async () => {
    mockLibrary.state = FAILED;
    await openApp('/chapelet');
    expect(screen.getByText('Les textes français du chapelet n’ont pas pu s’installer.')).toBeOnTheScreen();
    await press('Réessayer');
    expect(mockLibrary.retry).toHaveBeenCalledTimes(1);
    await becomes(INSTALLING);
    await becomes(deliver(SAMPLE_ROSARY));
    expectCross();
  });

  it('faute de place, dit combien il en manque', async () => {
    mockLibrary.state = { status: 'failed', reason: 'no-space', missingMegabytes: 12, detail: '' };
    await openApp('/chapelet');
    expect(screen.getByText(/^Il manque 12 Mo sur le téléphone/)).toBeOnTheScreen();
    await press('Prier en latin');
    expectCross();
  });

  it('un chapelet latin interrompu se reprend au même grain', async () => {
    mockLibrary.state = FAILED;
    await openApp('/chapelet');
    await press('Prier en latin');
    for (let step = 0; step < 3; step++) {
      await press('Suivant');
      await wait(400);
    }
    await screen.unmount();
    await openApp('/chapelet');
    await press('Prier en latin');
    expect(queryButton('Ave, 1 sur 3')).toBeOnTheScreen();
  });
});

describe('bibliothèque sans les textes du chapelet', () => {
  beforeEach(() => {
    mockLibrary.state = deliver(null);
  });

  it('le chapelet s’ouvre en latin, sans un mot de plus ; le mystère a son nom, sans méditation', async () => {
    await openApp('/chapelet?serie=joyful&mystere=1');
    const page = queryButton('Premier mystère joyeux : L’Annonciation');
    expect(page).toBeOnTheScreen();
    expect(screen.getByText('L’Annonciation', HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByText('Méditation', HIDDEN)).toBeNull();
    // Rien à lire : l'action ne se propose pas.
    expect(page!.props.accessibilityActions.map(({ label }: { label: string }) => label)).toEqual([
      ...['Commencer la dizaine', 'Grain précédent'],
    ]);
    await press('Commencer la dizaine');
    expect(queryButton('Pater, première dizaine')).toBeOnTheScreen();
    expect(screen.getByText(/^Pater noster/, HIDDEN)).toBeOnTheScreen();
  });

  it('réglé sur le français, il se dit quand même : en latin', async () => {
    createSettingsSession(preferences).update({ rosaryLanguage: 'french' });
    await openApp('/chapelet');
    await press('Suivant');
    expect(queryButton('Credo')).toBeOnTheScreen();
    expect(screen.getByText(/^Credo in Deum/, HIDDEN)).toBeOnTheScreen();
  });

  it('la feuille ne propose ni forme ni langue : il n’y en a qu’une', async () => {
    await openApp('/chapelet?mystere=1');
    await press('Mystères et réglages du chapelet');
    expect(screen.getByRole('radio', { name: 'Mystères : Joyeux' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: /^(Forme|Langue des prières) :/ })).toBeNull();
  });
});

describe('la Miséricorde, qui n’existe qu’en français', () => {
  it('attend ses textes, sans proposer un latin qui n’existe pas', async () => {
    await openApp(MERCY);
    expect(screen.getByRole('header', { name: 'Chapelet de la Miséricorde' })).toBeOnTheScreen();
    expect(queryButton('Prier en latin')).toBeNull();
    await becomes(FAILED);
    expect(queryButton('Prier en latin')).toBeNull();
    expect(queryButton('Réessayer')).toBeOnTheScreen();
    await becomes(deliver(SAMPLE_ROSARY));
    expectCross();
  });

  it('absente, elle le dit et mène au chapelet du jour, sans rien demander d’autre', async () => {
    mockLibrary.state = deliver(null);
    await openApp(MERCY);
    expect(screen.getByText('Le texte de ce chapelet n’est pas dans l’app.')).toBeOnTheScreen();
    await press('Prier le chapelet du jour');
    expect(screen.getByRole('header', { name: 'Le chapelet' })).toBeOnTheScreen();
    expectCross();
  });
});

describe('l’écran « Chapelets »', () => {
  it('celui du jour, la Miséricorde, puis les mystères de chaque série', async () => {
    mockLibrary.state = deliver(SAMPLE_ROSARY);
    await openApp('/chapelets');
    // Mercredi : les mystères glorieux.
    expect(screen.getByText('Mystères glorieux')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Mystères : Glorieux' })).toBeChecked();
    expect(screen.getByRole('button', { name: /La Pentecôte/ })).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole('radio', { name: 'Mystères : Lumineux' }));
    await userEvent.setup().press(screen.getByRole('button', { name: /Les Noces de Cana/ }));
    expect(queryButton('Deuxième mystère lumineux : Les Noces de Cana')).toBeOnTheScreen();
  });

  it.each([
    [/^Le chapelet d’aujourd’hui/, 'Le chapelet'],
    [/^Chapelet de la Miséricorde/, 'Chapelet de la Miséricorde'],
  ])('la carte %s ouvre son chapelet, à la croix', async (card, title) => {
    mockLibrary.state = deliver(SAMPLE_ROSARY);
    await openApp('/chapelets');
    await userEvent.setup().press(screen.getByRole('button', { name: card }));
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    expectCross();
  });

  it('sans ses textes, la Miséricorde ne se propose pas', async () => {
    mockLibrary.state = deliver(null);
    await openApp('/chapelets');
    expect(screen.queryByRole('button', { name: /Miséricorde/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Le chapelet d’aujourd’hui/ })).toBeOnTheScreen();
  });
});
