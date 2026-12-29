import { describe, expect, it } from 'vitest';
import { loadBookPlace, saveBookPlace } from '../../src/preferences/book-place.ts';
import { createMemoryStore } from './memory-store.ts';

const PLACE = { chapter: '3.21', line: 4, part: 0.5 };

describe('place gardée dans un livre', () => {
  it('se retrouve telle quelle ; chaque livre a la sienne', () => {
    const { store } = createMemoryStore();
    saveBookPlace(store, 'imitation', PLACE);
    saveBookPlace(store, 'combat', { chapter: '1.2', line: 0, part: 0 });
    expect(loadBookPlace(store, 'imitation')).toEqual(PLACE);
    expect(loadBookPlace(store, 'combat')).toEqual({ chapter: '1.2', line: 0, part: 0 });
    expect(loadBookPlace(store, 'autre')).toBeNull();
  });

  it('ne garde rien d’autre : ni jour, ni compte de ce qui a été lu', () => {
    const { store } = createMemoryStore();
    saveBookPlace(store, 'imitation', PLACE);
    expect(JSON.parse(store.get('book-places.v1') ?? '')).toEqual({ imitation: PLACE });
  });

  it('une place abîmée ne se reprend pas, et ne fait pas perdre les autres', () => {
    const { store } = createMemoryStore();
    store.set('book-places.v1', JSON.stringify({ a: { chapter: 3 }, b: PLACE, c: { ...PLACE, line: -1 } }));
    expect(loadBookPlace(store, 'a')).toBeNull();
    expect(loadBookPlace(store, 'b')).toEqual(PLACE);
    expect(loadBookPlace(store, 'c')).toBeNull();
    store.set('book-places.v1', 'pas du JSON');
    expect(loadBookPlace(store, 'b')).toBeNull();
    saveBookPlace(store, 'b', PLACE);
    expect(loadBookPlace(store, 'b')).toEqual(PLACE);
  });
});
