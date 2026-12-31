import { StyleSheet, View } from 'react-native';
import { toggleKeptVerse } from '../../companion/diary';
import type { ReadingPlan } from '../../companion/lectio-plan';
import { toGravure } from '../../companion/texts';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { Engraving } from '../../gravures/engraving';
import { GRAVURE_RATIOS } from '../../gravures/gravure-names';
import { useLibrary } from '../../library/library-context';
import type { BibleVerse, Book } from '../../library/library-types';
import { useReadKey } from '../../listening/read-aloud-context';
import { findReadVerse } from '../../listening/spoken-text';
import { isPortrait } from '../../personal/personal-session';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { PageText } from '../../ui/page';
import { ChapterFlow } from '../bible/chapter-flow';
import { splitFlow } from '../bible/chapter-flow-runs';
import type { HighlightColor } from '../bible/bible-notes';
import { nameChapter } from '../bible/reference';
import { useChapterComments } from '../bible/use-chapter-comments';
import { nameLectioChapter } from './lectio-listening';
import { readKeptVerse, writeKeptVerse } from './lectio-words';

const SIDE = SPACE[5] + 2;
const NONE: ReadonlySet<number> = new Set();
const NO_VERSES: readonly BibleVerse[] = [];

type LectioChapterProps = {
  readonly plan: ReadingPlan;
  readonly day: number;
  readonly book: Book;
  readonly chapter: number;
  readonly onComment: (book: Book, chapter: number, verse: number) => void;
};

/** Un chapitre à lire : sa gravure, son titre, son texte ; le verset touché se garde pour la méditation. */
export function LectioChapter({ plan, day, book, chapter, onComment }: LectioChapterProps) {
  const library = useLibrary();
  const readKey = useReadKey();
  const { shape, name: theme } = useAppTheme();
  const { ink } = useSectionGround('brown');
  const { lectio } = useDiary();
  const verses = library?.readChapter(plan.bible, book.id, chapter) ?? NO_VERSES;
  const comments = useChapterComments({ bible: plan.bible, book, chapter }, verses);
  const scene = plan.scenes[`${book.id}|${chapter}`];
  const gravure = scene === undefined ? null : toGravure(scene.gravure, isPortrait);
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
      {verses.length === 0 && <PageText isSoft>Ce chapitre n’est pas dans cette Bible.</PageText>}
      <PrayerMetricsProvider columnWidth={shape.width - 2 * SIDE} marginIn={SIDE}>
        <View style={styles.text}>
          {splitFlow(verses).map((block, index) => (
            <ChapterFlow
              key={block[0]?.number}
              verses={block}
              language="fr"
              isFirst={index === 0}
              commented={comments.verses}
              marks={comments.marks}
              chosen={NONE}
              colors={colors}
              noted={NONE}
              readVerse={findReadVerse(readKey, nameLectioChapter(book.id, chapter))}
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
