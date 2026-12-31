import type { BookLine } from '@vigilia/content-schema';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import Animated from 'react-native-reanimated';
import { linkToBookNote } from '../../books/book-address';
import {
  describeCardCredit,
  joinPassages,
  quotePassage,
  type BookSource,
  type TextSpan,
} from '../../books/book-passages';
import { copyText } from '../../device/clipboard-port';
import { useAppTheme } from '../../theme/app-theme';
import { say } from '../../ui/brief-notice';
import { PassageShareSheet } from '../bible/passage-share-sheet';
import { describePanelMove } from '../bible/panel-move';
import { VerseActions } from '../bible/verse-actions';
import {
  findBookNote,
  findCoveringBookNote,
  findSharedBookColor,
  listBookHighlights,
  toggleBookHighlight,
  type EditedChapter,
} from './book-notes';
import { changeBookNotes, useBookNotes } from './use-book-notes';

type ChosenSentencesProps = {
  readonly place: EditedChapter;
  readonly source: BookSource;
  readonly lines: readonly BookLine[];
  /** Phrases choisies, dans l'ordre du livre. */
  readonly spans: readonly TextSpan[];
  readonly onClose: () => void;
};

/** Phrases choisies dans la page : les surligner, y écrire, les copier, les partager. */
export function ChosenSentences({ place, source, lines, spans, onClose }: ChosenSentencesProps) {
  const router = useRouter();
  const { duration } = useAppTheme();
  const notes = useBookNotes();
  const [isSharing, setSharing] = useState(false);
  const text = joinPassages(lines, spans);
  const message = quotePassage(text, source);
  const openNote = () => {
    const written = findBookNote(notes, place, spans) ?? findCoveringBookNote(notes, place, spans);
    router.navigate(linkToBookNote(place, written?.spans ?? spans));
  };
  const copy = async () => {
    say((await copyText(message)) ? 'Passage copié.' : 'La copie n’est pas permise ici.');
  };
  const count = spans.length === 1 ? '1 phrase' : `${spans.length} phrases`;
  return (
    <>
      <Animated.View {...describePanelMove(duration.page > 0)}>
        <VerseActions
          hasTabsBelow
          reference={`${source.place === '' ? source.title : source.place} : ${count}`}
          color={findSharedBookColor(listBookHighlights(notes, place), spans)}
          onPaint={(color) =>
            changeBookNotes((current) => toggleBookHighlight(current, place, spans, color, Date.now()))
          }
          onNote={openNote}
          onCopy={() => void copy()}
          onShare={() => setSharing(true)}
          onClose={onClose}
        />
      </Animated.View>
      <PassageShareSheet
        visible={isSharing}
        {...{ text, message }}
        name={source.author}
        source={source.title}
        credit={describeCardCredit(source)}
        onClose={() => setSharing(false)}
      />
    </>
  );
}
