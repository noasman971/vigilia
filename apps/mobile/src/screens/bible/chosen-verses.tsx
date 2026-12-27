import { useRouter } from 'expo-router';
import { useState } from 'react';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { copyText } from '../../device/clipboard-port';
import { useAppTheme } from '../../theme/app-theme';
import { say } from '../../ui/brief-notice';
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
import { ShareSheet } from './share-sheet';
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
  readonly onComment?: (verse: number) => void;
  readonly onClose: () => void;
};

/** Le panneau monte du bas de l'écran, et y retourne plus vite. */
const PANEL = { arrives: 340, leaves: 220 } as const;

/** Versets choisis dans la page : les surligner, y écrire, les copier, les partager. */
export function ChosenVerses({ opening, places, verses, onComment, onClose }: ChosenVersesProps) {
  const router = useRouter();
  const { duration } = useAppTheme();
  const notes = useBibleNotes();
  const [isSharing, setSharing] = useState(false);
  const { book, chapter } = opening;
  const numbers = verses.map(({ number }) => number);
  const openNote = () => {
    // Un seul verset d'une note déjà écrite suffit pour la rouvrir.
    const covering = listNotes(notes, places).find((note) =>
      numbers.every((number) => note.verses.includes(number)),
    );
    const { verses: noted } = findNote(notes, places, numbers) ?? covering ?? { verses: numbers };
    router.navigate(linkToNote(places[0], noted));
  };
  const copy = async () => {
    const isCopied = await copyText(quoteVerses(opening, verses));
    say(isCopied ? 'Verset copié.' : 'La copie n’est pas permise ici.');
  };
  const [first] = numbers;
  return (
    <>
      <Animated.View
        entering={duration.page === 0 ? undefined : SlideInDown.duration(PANEL.arrives)}
        exiting={duration.page === 0 ? undefined : SlideOutDown.duration(PANEL.leaves)}
      >
        <VerseActions
          reference={formatReference(book, chapter, numbers)}
          color={findSharedColor(listHighlights(notes, places), numbers)}
          onPaint={(color) =>
            changeBibleNotes((current) => toggleHighlight(current, places, numbers, color, Date.now()))
          }
          onNote={openNote}
          onCopy={() => void copy()}
          onShare={() => setSharing(true)}
          onComment={onComment === undefined || first === undefined ? undefined : () => onComment(first)}
          onClose={onClose}
        />
      </Animated.View>
      <ShareSheet visible={isSharing} opening={opening} verses={verses} onClose={() => setSharing(false)} />
    </>
  );
}
