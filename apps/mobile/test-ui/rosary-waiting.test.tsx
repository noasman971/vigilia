// Chapelet dont les textes s'installent encore, ou n'ont pas pu : la page dit lequel, et ne propose le latin que s'il existe.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import type { LibraryState } from '../src/library/library-types';
import { openApp, takeReadyPhone } from './support/phone';

let mockState: LibraryState;
jest.mock('../src/library/library-context', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const actual = jest.requireActual<typeof import('../src/library/library-context')>(
    '../src/library/library-context',
  );
  const LibraryProvider = ({ children }: { readonly children: ReactNode }) =>
    createElement(actual.LibraryValueProvider, { state: mockState, children });
  return { ...actual, LibraryProvider };
});

const INSTALLING: LibraryState = { status: 'installing', receivedBytes: 0, totalBytes: null };
const FAILED: LibraryState = { status: 'failed', reason: 'unreadable', detail: 'essai' };

beforeEach(() => void takeReadyPhone());

const queryLatin = () => screen.queryByRole('button', { name: 'Prier en latin' });

describe.each([INSTALLING, FAILED])('textes : $status', (state) => {
  beforeEach(() => void (mockState = state));

  it.each([
    ['/chapelet', 'Le chapelet'],
    ['/chapelet?chapelet=rosaire', 'Le chapelet'],
  ])('%s : « %s », que la base a en latin', async (address, title) => {
    await openApp(address);
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    await userEvent.setup().press(queryLatin()!);
    expect(screen.getByText(/^In nómine Patris/)).toBeOnTheScreen();
  });

  it.each([
    ['/chapelet?forme=mercy', 'Chapelet de la Miséricorde'],
    ['/chapelet?chapelet=misericorde', 'Chapelet de la Miséricorde'],
    // Le nom des autres est dans la bibliothèque.
    ['/chapelet?chapelet=michel', 'Chapelet'],
  ])('%s : « %s », et aucun latin proposé', async (address, title) => {
    await openApp(address);
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    expect(screen.getByText(/^Les textes (français )?du chapelet/)).toBeOnTheScreen();
    expect(queryLatin()).toBeNull();
  });
});
