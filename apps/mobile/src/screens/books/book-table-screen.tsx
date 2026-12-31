import type { BookChapterEntry, BookDocument, BookPart } from '@vigilia/content-schema';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { nameChapter, nameEntry, nameNumber } from '../../books/book-texts';
import { useGoBack } from '../../navigation/use-go-back';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Fold } from '../../ui/fold';
import { PAGE_MARGIN, ScrollPage } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { MISSING, MissingBook } from './missing-book';
import { useBook, useCurrentPlace } from './use-book';

/** Table d'un livre : ce qu'il est, où l'on en est, ses parties et leurs chapitres. */
export function BookTableScreen({ id }: { readonly id: string }) {
  const book = useBook(id);
  return book === null ? <MissingBook>{MISSING.book}</MissingBook> : <BookTable id={id} book={book} />;
}

type BookTableProps = { readonly id: string; readonly book: BookDocument };

function BookTable({ id, book }: BookTableProps) {
  const router = useRouter();
  const goBack = useGoBack();
  const current = useCurrentPlace(id, book)?.chapter ?? null;
  const openChapter = (chapitre: string) =>
    router.navigate({ pathname: '/livre/[livre]/[chapitre]', params: { livre: id, chapitre } });
  const first = book.parts[0]?.chapters[0]?.id;
  return (
    <ScrollPage
      bottom="alone"
      header={
        <View style={styles.back}>
          <RoundButton icon="arrowLeft" label="Retour" onPress={goBack} />
          <RoundButton
            icon="search"
            label="Chercher dans ce livre"
            onPress={() => router.navigate({ pathname: '/livres/recherche', params: { livre: id } })}
          />
        </View>
      }
    >
      <View style={styles.titles}>
        <AppText type="day" heading style={styles.centered}>
          {book.title}
        </AppText>
        <AppText type="ui" family={FONT.text} style={styles.centered}>
          {book.author}
        </AppText>
        {book.translator !== null && (
          <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
            {`Traduit par ${book.translator}`}
          </AppText>
        )}
      </View>
      {current !== null ? (
        <ReadButton
          label="Reprendre la lecture"
          text={nameChapter(book, current)}
          onPress={() => openChapter(current)}
        />
      ) : (
        first !== undefined && <ReadButton label="Commencer la lecture" onPress={() => openChapter(first)} />
      )}
      <RowGroup>
        {book.parts.map((part, index) => (
          <PartRows
            key={part.name}
            part={part}
            isAlone={book.parts.length === 1}
            current={current}
            isInitiallyOpen={current === null ? index === 0 : hasChapter(part, current)}
            onOpen={openChapter}
          />
        ))}
        <Row
          title="À propos de ce livre"
          text="Son édition, sa licence, ce qui n’y est pas"
          onPress={() => router.navigate({ pathname: '/livre/[livre]/a-propos', params: { livre: id } })}
        />
      </RowGroup>
    </ScrollPage>
  );
}

const hasChapter = ({ chapters }: BookPart, id: string): boolean =>
  chapters.some((chapter) => chapter.id === id);

type ReadButtonProps = {
  readonly label: string;
  /** Où l'on en est. */
  readonly text?: string | null;
  readonly onPress: () => void;
};

/** Grande touche en tête de la table. */
function ReadButton({ label, text = null, onPress }: ReadButtonProps) {
  const { colors } = useAppTheme();
  const ink = [styles.centered, { color: colors.background }];
  return (
    <Touchable
      accessibilityLabel={text === null ? label : `${label}, ${text}`}
      onPress={onPress}
      style={[styles.read, { backgroundColor: colors.ink }]}
    >
      <AppText type="label" style={ink}>
        {label}
      </AppText>
      {text !== null && (
        <AppText type="small" family={FONT.text} style={ink}>
          {text}
        </AppText>
      )}
    </Touchable>
  );
}

type PartRowsProps = {
  readonly part: BookPart;
  /** Seule partie du livre : ses chapitres se montrent sans se replier. */
  readonly isAlone: boolean;
  /** Chapitre où l'on en est. */
  readonly current: string | null;
  readonly isInitiallyOpen: boolean;
  readonly onOpen: (chapter: string) => void;
};

function PartRows({ part, isAlone, current, isInitiallyOpen, onOpen }: PartRowsProps) {
  const rows = part.chapters.map((chapter, index) => (
    <ChapterRow
      key={chapter.id}
      chapter={chapter}
      part={part}
      isFirst={isAlone && index === 0}
      isCurrent={chapter.id === current}
      onPress={() => onOpen(chapter.id)}
    />
  ));
  if (isAlone) return <View>{rows}</View>;
  return (
    <Fold title={part.name} text={part.title || undefined} isInitiallyOpen={isInitiallyOpen}>
      {rows}
    </Fold>
  );
}

const HERE = 'Vous en êtes là';
/** Colonne des numéros, en lettres (`em`) : « XXXVIII », le plus long, y tient. */
const NUMBER_WIDTH_EM = 4;

type ChapterRowProps = {
  readonly chapter: BookChapterEntry;
  readonly part: BookPart;
  /** En haut de la carte : aucun filet au-dessus. */
  readonly isFirst: boolean;
  readonly isCurrent: boolean;
  readonly onPress: () => void;
};

function ChapterRow({ chapter, part, isFirst, isCurrent, onPress }: ChapterRowProps) {
  const { number } = chapter;
  const title = nameEntry(chapter);
  const { colors, shape } = useAppTheme();
  const { fontSize } = resolveTypeSize('small', shape.fontScale, shape.width);
  const name = number === null ? title : `${nameNumber(part, number)}, ${title}`;
  return (
    <Touchable
      accessibilityLabel={isCurrent ? `${name} ${HERE}` : name}
      onPress={onPress}
      style={[
        styles.chapter,
        shape.isNarrow && styles.narrow,
        { borderColor: colors.hairline },
        isFirst && styles.first,
      ]}
    >
      {number !== null && (
        <AppText
          type="small"
          family={FONT.textSemiBold}
          tone="rubric"
          style={!shape.isNarrow && { width: fontSize * NUMBER_WIDTH_EM }}
        >
          {number}
        </AppText>
      )}
      <View style={!shape.isNarrow && styles.chapterWords}>
        <AppText type="ui" family={FONT.text}>
          {title}
        </AppText>
        {isCurrent && (
          <AppText type="small" family={FONT.text} tone="rubric">
            {HERE}
          </AppText>
        )}
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  back: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE[2],
    paddingTop: SPACE[2],
  },
  titles: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingBottom: SPACE[5] },
  centered: { textAlign: 'center' },
  read: {
    gap: 2,
    marginHorizontal: PAGE_MARGIN,
    marginBottom: SPACE[5],
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[3],
    borderRadius: RADIUS.large,
  },
  chapter: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'flex-start',
    paddingVertical: SPACE[3],
    borderTopWidth: STROKE.hair,
  },
  first: { borderTopWidth: 0 },
  narrow: { flexDirection: 'column' },
  chapterWords: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
});
