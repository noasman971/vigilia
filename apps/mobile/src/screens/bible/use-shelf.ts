import type { TextLookup } from '@vigilia/content-reader';
import { useEffect } from 'react';
import { useContentState } from '../../content/content-context';
import { useLibrary } from '../../library/library-context';
import type { Library } from '../../library/library-types';
import { createShelf, type Shelf } from './shelf';
import { takeFormerNotes } from './use-bible-notes';

/** Une seule étagère par couple de bases ouvertes : les écrans de la Bible partagent ce qu'elle a déjà lu. */
let latest: { texts: TextLookup; library: Library | null; shelf: Shelf } | null = null;

function getShelf(texts: TextLookup, library: Library | null): Shelf {
  if (latest?.texts !== texts || latest.library !== library) {
    latest = { texts, library, shelf: createShelf(texts, library) };
  }
  return latest.shelf;
}

/** Bibles de ce téléphone ; `null` tant que la base de contenu n'est pas ouverte. */
export function useShelf(): Shelf | null {
  const { state } = useContentState();
  const library = useLibrary();
  const texts = state.status === 'ready' ? state.content.texts : null;
  useEffect(() => {
    if (texts !== null) takeFormerNotes(texts);
  }, [texts]);
  return texts === null ? null : getShelf(texts, library);
}
