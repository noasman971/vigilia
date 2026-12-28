import { useRouter } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { COMMENTATORS, type Commentator } from '../../companion/diary';
import { changeDiary, useDiary } from '../../companion/use-diary';
import type { Book } from '../../library/library-types';
import { useLibrary } from '../../library/library-context';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText, TextSpan } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { WIDE_BUTTON } from '../../ui/button-line';
import { capitalize } from '../../ui/liturgical-words';
import { PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { layoutFathers, layoutNotes } from './commentary-text';
import { CommentaryView } from './commentary-view';
import {
  chooseCommentator,
  COMMENTATOR_WORDS,
  findPassage,
  isGospel,
  readCommentaryBook,
  readCommentaryChapter,
} from './commentators';
import { formatReference } from './reference';
import type { ReadVerse } from './shelf';

/** Versets cités en tête, au plus. */
const MOST_QUOTED = 4;

type CommentarySheetProps = {
  readonly visible: boolean;
  readonly book: Book;
  readonly chapter: number;
  readonly verse: number;
  /** Texte qu'on lit. */
  readonly verses: readonly ReadVerse[];
  readonly onVerse: (verse: number) => void;
  readonly onClose: () => void;
};

/** Commentaire d'un verset : le commentateur, le texte expliqué, l'explication, puis le verset d'avant et d'après. */
export function CommentarySheet(props: CommentarySheetProps) {
  const { visible, book, chapter, verse, verses, onVerse, onClose } = props;
  const router = useRouter();
  const library = useLibrary();
  const scroll = useRef<ScrollViewInstance>(null);
  const commentator = chooseCommentator(useDiary().commentator, book.id);
  const notes = readCommentaryChapter(library, commentator, book.id, chapter);
  const passage = findPassage(notes, commentator, verse, verses.at(-1)?.number ?? verse);
  const quoted = verses.filter(({ number }) => number >= passage.first && number <= passage.last);
  const own = passage.at === null ? null : (notes?.[passage.at] ?? null);
  const read = (bible: string) =>
    (library?.readChapter(bible, book.id, chapter) ?? []).map(({ text }) => text).join(' ');
  const words = `${read('vulgate')} ${commentator === 'fillion' ? '' : read('fillion')}`;
  const introduction = readCommentaryBook(library, commentator, book.id)?.introduction ?? [];
  const show = (next: number) => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    onVerse(next);
  };
  const range = [passage.first, passage.last];
  const title = formatReference(book, chapter, listBetween(range[0] ?? verse, range[1] ?? verse));
  return (
    <BottomSheet visible={visible} title={title} variant="tall" scrollRef={scroll} onClose={onClose}>
      <View style={styles.content}>
        <View accessibilityRole="radiogroup" style={styles.names}>
          {COMMENTATORS.filter((name) => name !== 'peres' || isGospel(book.id)).map((name) => (
            <NameChip key={name} commentator={name} isChosen={name === commentator} />
          ))}
        </View>
        {quoted.length > 0 && <Quotation verses={quoted} />}
        {own === null ? (
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {`${commentator === 'peres' ? 'La Chaîne d’or' : capitalize(COMMENTATOR_WORDS[commentator].by)} ne dit rien sur ce verset.`}
          </AppText>
        ) : (
          <CommentaryView blocks={commentator === 'peres' ? layoutFathers(own) : layoutNotes(own, words)} />
        )}
        <View style={styles.neighbours}>
          <NeighbourButton verse={passage.previous} onPress={show} />
          <NeighbourButton verse={passage.next} onPress={show} />
        </View>
      </View>
      {(commentator === 'fillion' || introduction.length > 0) && (
        <View style={styles.introduction}>
          <RowGroup>
            <Row
              title="Introduction du livre"
              text={`Par ${COMMENTATOR_WORDS[commentator].by}`}
              onPress={() => {
                onClose();
                router.navigate({ pathname: '/bible/introduction', params: { livre: book.id } });
              }}
            />
          </RowGroup>
        </View>
      )}
    </BottomSheet>
  );
}

const listBetween = (first: number, last: number): readonly number[] =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

function NameChip({
  commentator,
  isChosen,
}: {
  readonly commentator: Commentator;
  readonly isChosen: boolean;
}) {
  const { colors } = useAppTheme();
  const { name } = COMMENTATOR_WORDS[commentator];
  return (
    <Touchable
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked: isChosen }}
      onPress={() => changeDiary((diary) => ({ ...diary, commentator }))}
      style={[
        styles.name,
        { borderColor: isChosen ? colors.ink : colors.hairline },
        isChosen && { backgroundColor: colors.ink },
      ]}
    >
      <AppText type="label" family={FONT.touch} style={isChosen && { color: colors.background }}>
        {name}
      </AppText>
    </Touchable>
  );
}

function Quotation({ verses }: { readonly verses: readonly ReadVerse[] }) {
  const { colors } = useAppTheme();
  const { settings } = useSettings();
  const size = settings.prayerSize * 0.95;
  const pieces: ReactNode[] = verses
    .slice(0, MOST_QUOTED)
    .flatMap(({ number, text }) => [
      <TextSpan key={number} tone="rubric" family={FONT.text}>{`${number} `}</TextSpan>,
      `${text} `,
    ]);
  return (
    <View style={[styles.quotation, { borderColor: colors.rubric }]}>
      <AppText type="ui" family={FONT.textItalic} style={{ fontSize: size, lineHeight: size * 1.42 }}>
        {pieces}
        {verses.length > MOST_QUOTED ? '[…]' : ''}
      </AppText>
    </View>
  );
}

function NeighbourButton({
  verse,
  onPress,
}: {
  readonly verse: number | null;
  readonly onPress: (verse: number) => void;
}) {
  return (
    <PillButton
      label={verse === null ? 'Verset' : `Verset ${verse}`}
      isDisabled={verse === null}
      onPress={() => verse !== null && onPress(verse)}
      style={WIDE_BUTTON}
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACE[4] },
  names: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2] },
  name: {
    minHeight: TARGET.minimum,
    paddingHorizontal: SPACE[4],
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.round,
  },
  quotation: { paddingLeft: SPACE[4], borderLeftWidth: STROKE.medium },
  neighbours: { flexDirection: 'row', gap: SPACE[3] },
  // La carte garde ses marges de page : la feuille a déjà les siennes.
  introduction: { marginHorizontal: -SPACE[4], paddingTop: SPACE[4] },
});
