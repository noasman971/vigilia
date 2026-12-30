import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { DAY_LECTIO_BIBLE } from '../../companion/day-meditations';
import { finishDayLectio, MAX_NOTE } from '../../companion/diary';
import { PrayerWords } from '../../companion/prayer-words';
import { changeDiary } from '../../companion/use-diary';
import { useToday } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { say } from '../../ui/brief-notice';
import { PAGE_MARGIN, PageText, SectionTitle } from '../../ui/page';
import { highlightVerses } from '../lectio/highlight-verses';
import { readKeptVerse } from '../lectio/lectio-words';
import { InputField } from '../me/input-field';
import { listNotes, writeReview } from './day-lectio-words';
import { KeptCard, StagePage, type StageProps } from './stage-page';

/** Agir : une seule résolution. « Terminer » range tout, et rend à l'accueil de la lectio. */
export function ActStage({ date, day, meditation, reference, onStage, onChange }: StageProps) {
  const router = useRouter();
  const today = useToday();
  const finish = () => {
    const notes = listNotes({ meditation, reference, written: day, today, now: Date.now() });
    // Refusé, rien n'est rangé : la page reste, avec ce qui est écrit, et l'app a dit pourquoi.
    if (!changeDiary((diary) => finishDayLectio(diary, date, notes))) return;
    highlightVerses(DAY_LECTIO_BIBLE, day.kept.map(readKeptVerse));
    router.dismissTo('/lectio');
    say('Résolution gardée dans Mon cahier. Deo gratias.');
  };
  return (
    <StagePage stage={4} onStage={onStage} next={{ label: 'Terminer', onPress: finish }}>
      <SectionTitle>Ma résolution</SectionTitle>
      <KeptCard>
        <PrayerWords text={meditation.resolution} />
      </KeptCard>
      <PageText>Une seule chose, simple, à faire aujourd’hui. Gardez celle-ci, ou écrivez la vôtre.</PageText>
      <View style={styles.own}>
        <InputField
          label="Ma propre résolution"
          value={day.resolution}
          onChange={(resolution) => onChange({ resolution })}
          maxLength={MAX_NOTE}
          isMultiline
        />
      </View>
      <PageText isSoft>{writeReview(meditation)}</PageText>
    </StagePage>
  );
}

const styles = StyleSheet.create({
  own: { paddingHorizontal: PAGE_MARGIN + SPACE[1], paddingTop: SPACE[5], paddingBottom: SPACE[5] },
});
