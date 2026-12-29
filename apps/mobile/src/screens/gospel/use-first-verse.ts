import { useMemo } from 'react';
import { describeGospelPlace } from '../../liturgy/gospel-name';
import { useBibleNotes } from '../bible/use-bible-notes';
import { useShelf } from '../bible/use-shelf';
import { findFirstVerse, listFrenchBibles, type GospelVerse } from './bible-gospel';

/**
 * Premier verset d'un évangile, dans la Bible française que lit la personne ; `null` si aucune n'a le passage.
 * @param reference Référence latine de l'évangile montré ; `null` : rien à chercher.
 */
export function useFirstVerse(reference: string | null): GospelVerse | null {
  const shelf = useShelf();
  const { bible: chosen } = useBibleNotes();
  return useMemo(() => {
    const place = describeGospelPlace(reference);
    return place === null ? null : findFirstVerse(listFrenchBibles(shelf?.offered ?? [], chosen), place);
  }, [reference, shelf, chosen]);
}
