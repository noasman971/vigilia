import { useMemo } from 'react';
import { useMassWords } from '../../companion/use-texts';
import type { Bible, BibleId } from '../../library/library-types';
import { describeGospelPlace, type GospelPlace } from '../../liturgy/gospel-name';
import { useBibleNotes } from '../bible/use-bible-notes';
import { useShelf } from '../bible/use-shelf';
import { findBibleGospel, listFrenchBibles } from './bible-gospel';
import { readMissalGospel, type MissalGospel } from './companion-gospel-text';
import type { GospelContent } from './gospel-content';

/** Français de l'évangile. `bible` : celle d'où il vient, à nommer ; `null` : c'est celui du missel. */
export type GospelFrench = MissalGospel & { readonly bible: Bible | null };

export type GospelInFrench = {
  /** Où le lire dans une Bible ; `null` : la référence ne se lit pas, ou ce jour n'a pas d'évangile à part. */
  readonly place: GospelPlace | null;
  readonly french: GospelFrench | null;
  /** Bible française à ouvrir ; `null` : la bibliothèque n'en a pas. */
  readonly bibleId: BibleId | null;
};

/** Français d'un évangile : celui du missel, sinon celui d'une Bible de la bibliothèque. */
export function useGospelFrench({ blocks, reference }: GospelContent): GospelInFrench {
  const words = useMassWords();
  const shelf = useShelf();
  const { bible: chosen } = useBibleNotes();
  return useMemo(() => {
    if (blocks.length === 0) return { place: null, french: null, bibleId: null };
    // Les versets sont ceux du latin montré, jamais ceux d'une autre messe du jour.
    const place = describeGospelPlace(reference);
    const bibles = listFrenchBibles(shelf?.offered ?? [], chosen);
    const missal = readMissalGospel(blocks, words);
    const own = missal !== null || place === null ? null : findBibleGospel(bibles, place);
    const french = missal === null ? own && { announcement: [], ...own } : { ...missal, bible: null };
    return { place, french, bibleId: french?.bible?.id ?? bibles[0]?.bible.id ?? null };
  }, [blocks, reference, words, shelf, chosen]);
}
