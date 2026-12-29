import { describe, expect, it } from 'vitest';
import { readBook } from '../../src/books/book-texts.ts';
import { findPlace, keepPlace } from '../../src/books/reading-place.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';
import { readBookDocument } from './fantasy-book.ts';

const book = readBook({ readDocument: readBookDocument }, 'bateau');
if (book === null) throw new Error('Livre inventé absent.');
const PLACE = { chapter: '1.2', line: 1, part: 0.5 };

describe('place à reprendre dans un livre', () => {
  it('celle qu’on a laissée, sans limite de temps', () => {
    const { store } = createMemoryStore();
    expect(findPlace(store, 'bateau', book)).toBeNull();
    keepPlace(store, 'bateau', PLACE);
    expect(findPlace(store, 'bateau', book)).toEqual(PLACE);
  });

  it('un chapitre que le livre n’a plus ne se reprend pas', () => {
    const { store } = createMemoryStore();
    keepPlace(store, 'bateau', { ...PLACE, chapter: '8.1' });
    expect(findPlace(store, 'bateau', book)).toBeNull();
  });

  it('« Reprendre là où j’étais » sur « Non » : rien ne se garde', () => {
    const { store, values } = createMemoryStore({ 'settings.v1': '{"resumeReading":false}' });
    keepPlace(store, 'bateau', PLACE);
    expect(values.has('book-places.v1')).toBe(false);
  });
});
