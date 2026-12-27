import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { toggleKeptVerse } from '../../companion/diary';
import { toGravure, type LectioPlan } from '../../companion/texts';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { Engraving } from '../../gravures/engraving';
import { GRAVURE_RATIOS } from '../../gravures/gravure-names';
import { useLibrary } from '../../library/library-context';
import type { Book } from '../../library/library-types';
import { isPortrait } from '../../personal/personal-session';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ChapterFlow } from '../bible/chapter-flow';
import { splitFlow } from '../bible/chapter-flow-runs';
import { chooseCommentator, readCommentaryChapter } from '../bible/commentators';
import type { HighlightColor } from '../bible/bible-notes';
import { nameChapter } from '../bible/reference';
import { readKeptVerse, writeKeptVerse } from './lectio-words';

export const LECTIO_BIBLE = 'fillion';
const SIDE = SPACE[5] + 2;
const NONE: ReadonlySet<number> = new Set();

type LectioChapterProps = {
  readonly plan: LectioPlan;
  readonly day: number;
  readonly book: Book;
  readonly chapter: number;
  readonly onComment: (book: Book, chapter: number, verse: number) => void;
};

/** Un chapitre à lire : sa gravure, son titre, son texte ; le verset touché se garde pour la méditation. */
export function LectioChapter({ plan, day, book, chapter, onComment }: LectioChapterProps) {
  const library = useLibrary();
  const { shape, name: theme } = useAppTheme();
  const { ink } = useSectionGround('brown');
  const { lectio, commentator: chosen } = useDiary();
  const verses = library?.readChapter(LECTIO_BIBLE, book.id, chapter) ?? [];
  const scene = plan.scenes[`${book.id}|${chapter}`];
  const gravure = scene === undefined ? null : toGravure(scene.gravure, isPortrait);
  const commented = useMemo(() => {
    if (chosen === null) return NONE;
    const notes = readCommentaryChapter(library, chooseCommentator(chosen, book.id), book.id, chapter);
    return new Set(Object.keys(notes ?? {}).map(Number));
  }, [library, chosen, book.id, chapter]);
  const kept = (lectio.kept[day] ?? []).map(readKeptVerse);
  const colors = new Map<number, HighlightColor>(
    kept
      .filter((verse) => verse.book === book.id && verse.chapter === chapter)
      .map(({ verse }) => [verse, 'gold']),
  );
  return (
    <View>
      {gravure !== null && theme !== 'church' && (
        <View style={styles.scene}>
          <Engraving name={gravure} ink={ink} ratio={GRAVURE_RATIOS[gravure]} style={styles.picture} />
          <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
            {scene?.title ?? ''}
          </AppText>
        </View>
      )}
      <View style={styles.titles}>
        <AppText type="small" family={FONT.text} tone="inkSoft" language="la" style={styles.centered}>
          {book.latinName}
        </AppText>
        <AppText type="day" heading style={styles.centered}>
          {nameChapter(book, chapter)}
        </AppText>
      </View>
      <PrayerMetricsProvider columnWidth={shape.width - 2 * SIDE} marginIn={SIDE}>
        <View style={styles.text}>
          {splitFlow(verses).map((block, index) => (
            <ChapterFlow
              key={block[0]?.number}
              verses={block}
              language="fr"
              isFirst={index === 0}
              commented={commented}
              chosen={NONE}
              colors={colors}
              noted={NONE}
              onToggle={(verse) =>
                changeDiary((diary) => toggleKeptVerse(diary, day, writeKeptVerse(book.id, chapter, verse)))
              }
              onComment={(verse) => onComment(book, chapter, verse)}
            />
          ))}
        </View>
      </PrayerMetricsProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { gap: SPACE[2], paddingHorizontal: SPACE[4], paddingTop: SPACE[5] },
  picture: { borderRadius: RADIUS.card },
  centered: { textAlign: 'center' },
  titles: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingTop: SPACE[4], paddingBottom: SPACE[3] },
  text: { paddingHorizontal: SIDE },
});
