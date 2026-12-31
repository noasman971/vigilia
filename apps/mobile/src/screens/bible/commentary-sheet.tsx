import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import type { Commentator } from '../../companion/diary';
import type { CommentaryNote } from '../../companion/texts';
import { changeDiary, useDiary } from '../../companion/use-diary';
import type { BibleId, Book, BookId } from '../../library/library-types';
import { useBookLibrary, useLibrary } from '../../library/library-context';
import { readCatenaLinks } from '../../links/link-tables';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { BottomSheet } from '../../ui/bottom-sheet';
import { WIDE_BUTTON } from '../../ui/button-line';
import { Chips, PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { linkToIntroduction } from './bible-address';
import { countCitations, describeOtherNumbers, describePassage, describeSilence } from './comment-marks';
import { layoutNotes } from './commentary-text';
import { CommentaryView } from './commentary-view';
import {
  chooseIntroducer,
  chooseOpened,
  COMMENTATOR_WORDS,
  findCommentaryChapter,
  findPassage,
  listCommentators,
  readCommentaryChapter,
  type CommentaryPassage,
} from './commentators';
import { FathersCards } from './fathers-cards';
import { PassageLine, Quotation } from './passage-head';
import { formatReference } from './reference';
import type { ReadVerse } from './shelf';
import { useShelf } from './use-shelf';

type CommentarySheetProps = {
  readonly visible: boolean;
  /** Bible qu'on lit : ses numéros ne sont pas toujours ceux du commentaire. Sans elle : ceux de la Vulgate. */
  readonly bible?: BibleId;
  readonly book: Book;
  readonly chapter: number;
  readonly verse: number;
  /** Texte qu'on lit. */
  readonly verses: readonly ReadVerse[];
  readonly onVerse: (verse: number) => void;
  readonly onClose: () => void;
};

/**
 * Commentateur de la feuille. Dans un évangile, elle s'ouvre toujours sur les Pères ; un autre s'y choisit pour cette fois,
 * et reste d'un verset à l'autre. Ailleurs, le choix est celui du réglage.
 */
function useSheetCommentator(book: BookId, visible: boolean) {
  const library = useLibrary();
  const { commentator: chosen } = useDiary();
  const [picked, setPicked] = useState<Commentator | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setPicked(null);
  }
  const opened = chooseOpened(library, chosen, book);
  const isForNow = opened === 'peres';
  return {
    commentator: isForNow ? (picked ?? opened) : opened,
    choose: (commentator: Commentator) =>
      isForNow ? setPicked(commentator) : changeDiary((diary) => ({ ...diary, commentator })),
  };
}

const listBetween = (first: number, last: number): readonly number[] =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

/** Commentaire d'un verset : sa référence, son texte, puis ce qu'en disent les Pères ou un autre commentateur. */
export function CommentarySheet(props: CommentarySheetProps) {
  const { visible, bible, book, chapter, verse, verses, onVerse, onClose } = props;
  const library = useLibrary();
  const shelf = useShelf();
  const scroll = useRef<ScrollViewInstance>(null);
  const { commentator, choose } = useSheetCommentator(book.id, visible);
  if (commentator === null) return null;
  const commented = findCommentaryChapter(shelf, commentator, { bible, book: book.id, chapter });
  const notes = readCommentaryChapter(library, commentator, book.id, commented);
  const passage = findPassage(notes, commentator, verse, verses.at(-1)?.number ?? verse);
  const show = (next: number) => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    onVerse(next);
  };
  return (
    <BottomSheet
      visible={visible}
      title={formatReference(book, chapter, listBetween(passage.first, passage.last))}
      variant="tall"
      scrollRef={scroll}
      onClose={onClose}
    >
      <PassageComment
        book={book}
        chapter={commented}
        commentator={commentator}
        passage={passage}
        notes={passage.at === null ? null : (notes?.[passage.at] ?? null)}
        verses={verses}
        onChoose={choose}
        onShow={show}
        onClose={onClose}
      />
      <IntroductionRow book={book} commentator={commentator} onClose={onClose} />
    </BottomSheet>
  );
}

type PassageCommentProps = Pick<CommentarySheetProps, 'book' | 'verses'> & {
  readonly commentator: Commentator;
  /** Chapitre du commentaire ; `null` : ses versets n'ont pas les numéros de ceux qu'on lit. */
  readonly chapter: number | null;
  readonly passage: CommentaryPassage;
  /** Ce qu'il en dit ; `null` : rien. */
  readonly notes: readonly CommentaryNote[] | null;
  readonly onChoose: (commentator: Commentator) => void;
  readonly onShow: (verse: number) => void;
  readonly onClose: () => void;
};

/** En tête de la feuille : ce que ce commentateur explique ici, ou pourquoi il n'y a rien. */
function describeNotes({ commentator, chapter, passage, notes }: PassageCommentProps): string {
  if (chapter === null) return describeOtherNumbers(commentator);
  if (notes === null) return describeSilence(commentator);
  return describePassage(commentator, passage, commentator === 'peres' ? countCitations(notes) : 0);
}

/** Contenu de la feuille, monté seulement quand elle est ouverte. */
function PassageComment(props: PassageCommentProps) {
  const { book, chapter, commentator, passage, notes, verses, onChoose, onShow, onClose } = props;
  const library = useLibrary();
  const { margins } = useAppTheme();
  const offered = useMemo(() => listCommentators(library, book.id), [library, book.id]);
  const quoted = verses.filter(({ number }) => number >= passage.first && number <= passage.last);
  return (
    <View style={styles.content}>
      <PassageLine passage={passage} sentence={describeNotes(props)} onShow={onShow} />
      {quoted.length > 0 && <Quotation key={`versets ${passage.first}`} verses={quoted} />}
      {offered.length > 1 && (
        <View style={{ marginHorizontal: -margins.margin }}>
          <Chips
            label="Commentaire"
            choices={offered.map((value) => ({ value, label: COMMENTATOR_WORDS[value].name }))}
            value={commentator}
            onChange={onChoose}
          />
        </View>
      )}
      {notes !== null &&
        chapter !== null &&
        (commentator === 'peres' ? (
          <CatenaCards key={`citations ${passage.first}`} {...{ book, chapter, passage, notes, onClose }} />
        ) : (
          <Explanation book={book} chapter={chapter} commentator={commentator} notes={notes} />
        ))}
      <Neighbours passage={passage} onShow={onShow} />
    </View>
  );
}

type CatenaCardsProps = Pick<PassageCommentProps, 'book' | 'passage' | 'onClose'> & {
  readonly chapter: number;
  readonly notes: readonly CommentaryNote[];
};

/** Extraits de la Chaîne d'or. Quand l'un nomme une œuvre que l'app a, son nom l'ouvre. */
function CatenaCards({ book, chapter, passage, notes, onClose }: CatenaCardsProps) {
  const router = useRouter();
  const library = useBookLibrary();
  const links = useMemo(() => readCatenaLinks(library, book.id, chapter), [library, book.id, chapter]);
  const open = (work: string) => {
    const [livre = '', chapitre] = work.split('/');
    onClose();
    router.navigate(
      chapitre === undefined
        ? { pathname: '/livre/[livre]', params: { livre } }
        : { pathname: '/livre/[livre]/[chapitre]', params: { livre, chapitre } },
    );
  };
  return (
    <FathersCards
      notes={notes}
      findWork={(rank) => links?.[`${passage.at ?? ''}/${rank}`]}
      onOpenWork={open}
    />
  );
}

/** Explication d'un commentateur, dont les mots repris du texte ressortent. */
function Explanation({
  book,
  chapter,
  commentator,
  notes,
}: Pick<PassageCommentProps, 'book' | 'commentator'> & {
  readonly chapter: number;
  readonly notes: readonly CommentaryNote[];
}) {
  const library = useLibrary();
  const blocks = useMemo(() => {
    const read = (bible: string) =>
      (library?.readChapter(bible, book.id, chapter) ?? []).map(({ text }) => text).join(' ');
    return layoutNotes(notes, `${read('vulgate')} ${commentator === 'fillion' ? '' : read('fillion')}`);
  }, [library, notes, commentator, book.id, chapter]);
  return <CommentaryView blocks={blocks} />;
}

/** Les mêmes passages voisins qu'en haut, à la fin de la lecture. */
function Neighbours({ passage, onShow }: Pick<PassageCommentProps, 'passage' | 'onShow'>) {
  const draw = (verse: number | null) =>
    verse === null ? (
      <View style={WIDE_BUTTON} />
    ) : (
      <PillButton label={`Verset ${verse}`} onPress={() => onShow(verse)} style={WIDE_BUTTON} />
    );
  return (
    <View style={styles.neighbours}>
      {draw(passage.previous)}
      {draw(passage.next)}
    </View>
  );
}

function IntroductionRow({
  book,
  commentator,
  onClose,
}: Pick<CommentarySheetProps, 'book' | 'onClose'> & { readonly commentator: Commentator }) {
  const router = useRouter();
  // Celle du commentateur montré, ou rien.
  if (chooseIntroducer(useLibrary(), commentator, book.id) !== commentator) return null;
  return (
    // La carte garde ses marges de page : la feuille a déjà les siennes.
    <View style={styles.introduction}>
      <RowGroup>
        <Row
          title="Introduction du livre"
          text={`Par ${COMMENTATOR_WORDS[commentator].by}`}
          onPress={() => {
            onClose();
            router.navigate(linkToIntroduction(book.id, commentator));
          }}
        />
      </RowGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACE[4] },
  neighbours: { flexDirection: 'row', gap: SPACE[3] },
  introduction: { marginHorizontal: -SPACE[4], paddingTop: SPACE[4] },
});
