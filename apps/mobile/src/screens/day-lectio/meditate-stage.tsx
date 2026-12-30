import type { Reflection } from '@vigilia/content-schema';
import { StyleSheet, View } from 'react-native';
import { DAY_LECTIO_BIBLE, readExcerpt } from '../../companion/day-meditations';
import { MAX_NOTE } from '../../companion/diary';
import { PrayerWords } from '../../companion/prayer-words';
import { useLibrary } from '../../library/library-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PAGE_MARGIN, PageText } from '../../ui/page';
import { InputField } from '../me/input-field';
import { nameFather } from './day-lectio-words';
import { nameGospel } from './lectio-of-day';
import { StagePage, type StageProps } from './stage-page';

/** Méditer : trois réflexions, puis ce que l'on veut garder. */
export function MeditateStage({ day, meditation, onStage, onChange }: StageProps) {
  const { colors } = useAppTheme();
  const { reflections, gospel } = meditation;
  return (
    <StagePage stage={1} onStage={onStage}>
      {reflections.map((reflection, index) => (
        <View
          key={index}
          style={[index > 0 && [styles.next, { borderColor: colors.hairline }], styles.reflection]}
        >
          <ReflectionText rank={index + 1} reflection={reflection} book={gospel.book} />
        </View>
      ))}
      <View style={styles.note}>
        <InputField
          label="Ce que je veux garder"
          value={day.note}
          onChange={(note) => onChange({ note })}
          maxLength={MAX_NOTE}
          isMultiline
        />
      </View>
      <PageText isSoft>Votre note ira dans Mon cahier.</PageText>
    </StagePage>
  );
}

type ReflectionTextProps = {
  readonly rank: number;
  readonly reflection: Reflection;
  readonly book: StageProps['meditation']['gospel']['book'];
};

/** Extrait d'un verset, lu dans la Bible de l'app : la méditation n'en garde que la place. */
export function useExcerpt({ verse }: Reflection, book: ReflectionTextProps['book']): string {
  const library = useLibrary();
  const found = library
    ?.readChapter(DAY_LECTIO_BIBLE, book, verse.chapter)
    .find(({ number }) => number === verse.verse);
  return found === undefined ? '' : readExcerpt(found.text, verse);
}

/** Une réflexion : le verset, quelques mots, la parole d'un Père, une question. */
function ReflectionText({ rank, reflection, book }: ReflectionTextProps) {
  const { colors } = useAppTheme();
  const { verse, text, father, question } = reflection;
  const { chapter, verse: number } = verse;
  return (
    <>
      <View style={styles.head}>
        <AppText type="block" family={FONT.display} tone="rubric">
          {String(rank)}
        </AppText>
        <View style={styles.verse}>
          <AppText type="block" heading>
            {useExcerpt(reflection, book)}
          </AppText>
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {nameGospel({ book, ranges: [{ chapter, first: number, last: number }] })}
          </AppText>
        </View>
      </View>
      <PrayerWords text={text} />
      <View style={[styles.father, { borderColor: colors.rubric }]}>
        <PrayerWords text={`« ${father.quote} »`} isItalic />
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {nameFather(father.name)}
        </AppText>
      </View>
      <View style={[styles.question, { backgroundColor: colors.block }]}>
        <PrayerWords text={question} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  reflection: { gap: SPACE[4], marginHorizontal: SPACE[5], paddingTop: SPACE[5] },
  next: { marginTop: SPACE[6], borderTopWidth: STROKE.hair },
  head: { flexDirection: 'row', gap: SPACE[3] },
  verse: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: SPACE[1] },
  father: { gap: SPACE[2], paddingLeft: SPACE[4], borderLeftWidth: STROKE.strong },
  question: { padding: SPACE[4], borderRadius: RADIUS.card },
  note: { paddingHorizontal: PAGE_MARGIN + SPACE[1], paddingTop: SPACE[7], paddingBottom: SPACE[2] },
});
