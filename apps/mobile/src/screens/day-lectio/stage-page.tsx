import type { DayMeditation } from '@vigilia/content-schema';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { DAY_LECTIO_BIBLE } from '../../companion/day-meditations';
import type { DayLectio, KeptVerse } from '../../companion/diary';
import { PrayerWords } from '../../companion/prayer-words';
import { useLibrary } from '../../library/library-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useSharedButton } from '../../ui/button-line';
import { PAGE_MARGIN, ScrollPage } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { PageFooter } from '../confession/page-footer';
import { readKeptVerse } from '../lectio/lectio-words';
import { StepHeader } from '../lectio/step-header';
import { DAY_STEP_NAMES } from './day-lectio-words';
import { nameGospel } from './lectio-of-day';

/** Ce que chaque temps reçoit. */
export type StageProps = {
  readonly date: string;
  readonly day: DayLectio;
  readonly meditation: DayMeditation;
  /** « Saint Luc 2, 15-20 ». */
  readonly reference: string;
  readonly onStage: (stage: number) => void;
  readonly onChange: (change: Partial<DayLectio>) => void;
};

type StagePageProps = Pick<StageProps, 'onStage'> & {
  /** Rang de ce temps. */
  readonly stage: number;
  /** Bouton qui mène au temps suivant : son nom, sauf au dernier. */
  readonly next?: { readonly label: string; readonly onPress: () => void };
  /** Avant ce bouton. */
  readonly beside?: ReactNode;
  readonly children: ReactNode;
};

/** Page d'un temps : les cinq temps en haut, le suivant au pied. */
export function StagePage({ stage, onStage, next, beside, children }: StagePageProps) {
  const button = useSharedButton();
  const { label, onPress } = next ?? {
    label: DAY_STEP_NAMES[stage + 1] ?? '',
    onPress: () => onStage(stage + 1),
  };
  return (
    <ScrollPage
      bottom="alone"
      header={<StepHeader names={DAY_STEP_NAMES} step={stage} onStep={onStage} />}
      footer={
        <PageFooter>
          {beside}
          <PillButton isMain label={label} onPress={onPress} style={button} />
        </PageFooter>
      }
    >
      {children}
    </ScrollPage>
  );
}

/** Texte à prier, aux marges de la page, et le mot qui dit d'où il vient. */
export function Prayed({ children, source }: { readonly children: ReactNode; readonly source?: string }) {
  return (
    <View style={styles.prayed}>
      {children}
      {source !== undefined && (
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {source}
        </AppText>
      )}
    </View>
  );
}

/** Carte : une parole à garder, et sa référence. */
export function KeptCard({
  children,
  reference,
}: {
  readonly children: ReactNode;
  readonly reference?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.block }]}>
      {children}
      {reference !== undefined && (
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {reference}
        </AppText>
      )}
    </View>
  );
}

export type ShownVerse = { readonly key: KeptVerse; readonly text: string; readonly reference: string };

/** Versets gardés pendant la lecture, avec leur texte, dans l'ordre de l'évangile. */
export function useKeptVerses({
  day,
  meditation,
}: Pick<StageProps, 'day' | 'meditation'>): readonly ShownVerse[] {
  const library = useLibrary();
  const { book } = meditation.gospel;
  return day.kept
    .map((key) => ({ key, ...readKeptVerse(key) }))
    .sort((one, other) => one.chapter - other.chapter || one.verse - other.verse)
    .flatMap(({ key, chapter, verse }) => {
      const found = library
        ?.readChapter(DAY_LECTIO_BIBLE, book, chapter)
        .find(({ number }) => number === verse);
      if (found === undefined) return [];
      const reference = nameGospel({ book, ranges: [{ chapter, first: verse, last: verse }] });
      return [{ key, text: found.text, reference }];
    });
}

/** Verset entre guillemets, sur sa carte. */
export function VerseCard({ text, reference }: Pick<ShownVerse, 'text' | 'reference'>) {
  return (
    <KeptCard reference={reference}>
      <PrayerWords text={`« ${text} »`} />
    </KeptCard>
  );
}

const styles = StyleSheet.create({
  prayed: { gap: SPACE[2], paddingHorizontal: SPACE[5] },
  card: {
    gap: SPACE[2],
    marginHorizontal: PAGE_MARGIN,
    marginBottom: SPACE[3],
    padding: SPACE[4],
    borderRadius: RADIUS.card,
  },
});
