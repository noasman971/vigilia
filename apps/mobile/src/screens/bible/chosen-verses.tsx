import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import {
  findNote,
  listHighlights,
  listNotes,
  toggleHighlight,
  type HighlightColor,
  type Places,
} from './bible-notes';
import { linkToNote } from './bible-address';
import type { Opening } from './opening';
import { formatReference, quoteVerses } from './reference';
import type { ReadVerse } from './shelf';
import { changeBibleNotes, useBibleNotes } from './use-bible-notes';
import { VerseActions } from './verse-actions';

/** Couleur que tous ces versets ont, ou `null`. */
function findSharedColor(colors: ReadonlyMap<number, HighlightColor>, verses: readonly number[]) {
  const [first, ...others] = verses.map((verse) => colors.get(verse) ?? null);
  return first !== undefined && others.every((color) => color === first) ? first : null;
}

type ChosenVersesProps = {
  readonly opening: Opening;
  /** Chapitres où une marque vaut verset à verset (`listSamePlaces`). */
  readonly places: Places;
  readonly verses: readonly ReadVerse[];
  readonly onClose: () => void;
};

/** Versets choisis dans la page : les surligner, y écrire, les partager. */
export function ChosenVerses({ opening, places, verses, onClose }: ChosenVersesProps) {
  const router = useRouter();
  const notes = useBibleNotes();
  const { reading, book, chapter } = opening;
  const numbers = verses.map(({ number }) => number);
  const openNote = () => {
    // Un seul verset d'une note déjà écrite suffit pour la rouvrir.
    const covering = listNotes(notes, places).find((note) =>
      numbers.every((number) => note.verses.includes(number)),
    );
    const { verses: noted } = findNote(notes, places, numbers) ?? covering ?? { verses: numbers };
    router.navigate(linkToNote(places[0], noted));
  };
  // Le partage du téléphone propose aussi de copier.
  const share = () =>
    void Share.share({ message: quoteVerses(reading.bible, book, chapter, verses) }).catch(() => undefined);
  return (
    <VerseActions
      reference={formatReference(book, chapter, numbers)}
      color={findSharedColor(listHighlights(notes, places), numbers)}
      onPaint={(color) =>
        changeBibleNotes((current) => toggleHighlight(current, places, numbers, color, Date.now()))
      }
      onNote={openNote}
      onShare={share}
      onClose={onClose}
    />
  );
}
