import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { announce } from '../../accessibility/announce';
import type { BibleId, BookId } from '../../library/library-types';
import { ListenButton } from '../../listening/listen-button';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { describePassage, readPassage, type BibleParams } from './bible-address';
import { BibleHeader } from './bible-header';
import {
  chooseBible,
  hasBookmark,
  keepPlace,
  listMarkedBibles,
  toggleBookmark,
  type VerseLayout,
} from './bible-notes';
import { BibleSheet, type BibleSheetKind } from './bible-sheet';
import { BooksSheet } from './books-sheet';
import { findAnswer, listSamePlaces, matchChapter } from './chapter-match';
import { ChapterPage, type ChapterArrival, type ChapterPageHandle } from './chapter-page';
import type { SecondText } from './chapter-text';
import { placeOf, resolveOpening, type Opening } from './opening';
import { nameChapter } from './reference';
import { selectReading, type Reading, type Shelf } from './shelf';
import { useBibleListening } from './use-bible-listening';
import { changeBibleNotes, useBibleNotes } from './use-bible-notes';
import { useShelf } from './use-shelf';
import { nameVersions } from './version-name';

/** Onglet « Bible » : au passage demandé, ou au dernier chapitre lu. */
export function BibleScreen() {
  const params = useLocalSearchParams<BibleParams>();
  const { settings } = useSettings();
  const shelf = useShelf();
  const notes = useBibleNotes();
  useScreenAwake(settings.keepAwake, 'bible');
  const opening = shelf && resolveOpening(shelf, notes, readPassage(params));
  if (shelf === null || opening === null) {
    return (
      <ScrollPage bottom="tabs" header={<PageHeader title="Bible" />}>
        <PageText>La Bible n’a pas pu s’ouvrir.</PageText>
      </ScrollPage>
    );
  }
  return <OpenBible shelf={shelf} opening={opening} call={String(params.appel ?? '')} />;
}

/** Seconde Bible, si le lecteur en a choisi une et qu'elle a ce chapitre. */
function findSecond(
  shelf: Shelf,
  { reading, book, chapter }: Opening,
  id: BibleId | null,
): SecondText | null {
  const second = id === null || id === reading.bible.id ? null : shelf.find(id);
  if (second === null) return null;
  const match = matchChapter(reading, second, book.id, chapter);
  return match.chapters.length === 0 ? null : { reading: second, ...match };
}

/** Retient le chapitre ouvert, sauf un repli : le passage demandé viendra avec sa Bible. */
function useKeptPlace(opening: Opening) {
  const { bible, book, chapter } = placeOf(opening);
  const { isAsked } = opening;
  useEffect(() => {
    if (isAsked) changeBibleNotes((notes) => keepPlace(notes, { bible, book, chapter }));
  }, [isAsked, bible, book, chapter]);
}

/** Mouvement du chapitre ouvert, d'après celui d'avant. Le premier de la visite est déjà là. */
function useArrival({ all }: Shelf, { book, chapter }: Opening): ChapterArrival | null {
  const [seen, setSeen] = useState({ book: book.id, chapter, arrival: null as ChapterArrival | null });
  if (seen.book === book.id && seen.chapter === chapter) return seen.arrival;
  const books = all[0]?.books ?? [];
  const isKnown = books.some(({ id }) => id === seen.book);
  const arrival = seen.book !== book.id && isKnown ? 'book' : chapter > seen.chapter ? 'next' : 'previous';
  setSeen({ book: book.id, chapter, arrival });
  return arrival;
}

type OpenBibleProps = {
  readonly shelf: Shelf;
  readonly opening: Opening;
  /** Change à chaque appui sur un lien : la page se remet au verset demandé. */
  readonly call: string;
};

type SheetState = { readonly kind: BibleSheetKind | 'books'; readonly isOpen: boolean };

function OpenBible({ shelf, opening, call }: OpenBibleProps) {
  const router = useRouter();
  const notes = useBibleNotes();
  const page = useRef<ChapterPageHandle>(null);
  const [sheet, setSheet] = useState<SheetState>({ kind: 'options', isOpen: false });
  const { reading, book, chapter, verse } = opening;
  const second = findSecond(shelf, opening, notes.second);
  const samePlaces = listSamePlaces(shelf, reading, book.id, chapter, listMarkedBibles(notes, book.id));
  const chapterName = nameChapter(book, chapter);
  useKeptPlace(opening);
  const arrival = useArrival(shelf, opening);

  const listening = useBibleListening({
    opening,
    readTopVerse: () => page.current?.readTopVerse() ?? null,
    onOpen: (next) => show(reading, next.book.id, next.chapter, null),
  });

  const openSheet = (kind: SheetState['kind']) => setSheet({ kind, isOpen: true });
  // Le contenu reste le même pendant que la feuille s'en va.
  const closeSheet = () => setSheet(({ kind }) => ({ kind, isOpen: false }));
  const show = (target: Reading, bookId: BookId, next: number, at: number | null) =>
    router.setParams(describePassage({ bible: target.bible.id, book: bookId, chapter: next }, at));
  const openChapter = (bookId: BookId, next: number) => {
    closeSheet();
    // Le psautier latin n'a que les psaumes : un autre livre s'ouvre dans la Bible choisie.
    const target = reading.countChapters(bookId) > 0 ? reading : selectReading(shelf, notes.bible);
    show(target, bookId, next, null);
    const opened = target.books.find(({ id }) => id === bookId);
    if (opened !== undefined) announce(nameChapter(opened, next));
  };
  const chooseVersion = (next: Reading) => {
    closeSheet();
    if (next === reading) return;
    const answer = findAnswer(reading, next, book.id, chapter, page.current?.readTopVerse() ?? null);
    if (answer === null) return;
    if (shelf.offered.includes(next)) {
      const former = shelf.offered.includes(reading) ? reading.bible.id : null;
      changeBibleNotes((current) => chooseBible(current, next.bible.id, former));
    }
    show(next, book.id, answer.chapter, answer.verse);
  };
  /** Change la page sans quitter le verset qu'on lit. */
  const change = (choice: { readonly second?: BibleId | null; readonly layout?: VerseLayout }) => {
    const at = page.current?.readTopVerse() ?? null;
    changeBibleNotes((current) => ({ ...current, ...choice }));
    show(reading, book.id, chapter, at);
  };
  return (
    <>
      <ChapterPage
        key={[reading.bible.id, book.id, chapter, verse, call, notes.layout, second?.reading.bible.id].join()}
        ref={page}
        opening={opening}
        second={second}
        layout={notes.layout}
        samePlaces={samePlaces}
        arrival={arrival}
        listening={listening}
        onOpen={openChapter}
        header={
          <BibleHeader
            chapterName={chapterName}
            versionName={nameVersions(reading.bible, second?.reading.bible ?? null)}
            listenButton={<ListenButton listening={listening} />}
            isBookmarked={hasBookmark(notes, samePlaces.chapter)}
            onSearch={() => router.navigate('/bible/recherche')}
            onOptions={() => openSheet('options')}
            onChooseChapter={() => openSheet('books')}
            onChooseVersion={() => openSheet('versions')}
            onBookmark={() =>
              changeBibleNotes((current) => toggleBookmark(current, samePlaces.chapter, Date.now()))
            }
          />
        }
      />
      <BooksSheet
        visible={sheet.isOpen && sheet.kind === 'books'}
        reading={shelf.offered.includes(reading) ? reading : selectReading(shelf, notes.bible)}
        opening={opening}
        onChoose={openChapter}
        onClose={closeSheet}
      />
      <BibleSheet
        visible={sheet.isOpen && sheet.kind !== 'books'}
        kind={sheet.kind === 'versions' ? 'versions' : 'options'}
        shelf={shelf}
        opening={opening}
        second={second?.reading.bible ?? null}
        layout={notes.layout}
        onVersions={() => openSheet('versions')}
        onChooseVersion={chooseVersion}
        onChooseSecond={(id) => {
          closeSheet();
          change({ second: id });
        }}
        onChooseLayout={(layout) => change({ layout })}
        onKeptVerses={() => {
          closeSheet();
          router.navigate('/bible/versets');
        }}
        onClose={closeSheet}
      />
    </>
  );
}
