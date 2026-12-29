import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { countFaults } from '../../companion/diary';
import { useDiary } from '../../companion/use-diary';
import { useExamination } from '../../companion/use-texts';
import { SPACE } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { CoverHeader, ScrollPage } from '../../ui/page';
import { PictureBand } from '../../ui/picture-cards';
import { Row, RowGroup } from '../../ui/rows';
import { NextConfessionCard } from '../churches/next-confession-card';
import { DiaryNotice } from './diary-notice';
import { countWords } from './fault-words';
import { LastConfession } from './last-confession';
import { useReminderWords } from './use-reminder-words';

/** Confession : l'examen, le déroulement, le cahier, et depuis quand. */
export function ConfessionScreen() {
  const router = useRouter();
  const ground = useSectionGround('purple');
  const diary = useDiary();
  const count = countFaults(diary);
  const { notebook } = diary;
  const reminderWords = useReminderWords();
  const hasExamination = useExamination() !== null;
  return (
    <ScrollPage bottom="alone" isFullBleed>
      <CoverHeader title="Confession" gravure="confession" focus={[50, 42]} ground={ground} />
      <DiaryNotice />
      <NextConfessionCard />
      <View style={styles.band}>
        {hasExamination && (
          <PictureBand
            gravure="beichte"
            ground={ground}
            title="Examen de conscience"
            text={
              count === 0
                ? 'Commandements, préceptes, péchés capitaux'
                : `${countWords(count, 'point')} à dire`
            }
            onPress={() => router.navigate('/examen')}
          />
        )}
      </View>
      <RowGroup>
        <Row
          title="Se confesser pas à pas"
          text="Ce que l’on dit, et l’acte de contrition"
          onPress={() => router.navigate('/examen/guide')}
        />
        <Row title="Rappel" text={reminderWords} onPress={() => router.navigate('/rappel')} />
        <Row
          title="Mon cahier"
          text={
            notebook.length === 0 ? 'Résolutions, conseils, pénitence' : countWords(notebook.length, 'note')
          }
          onPress={() => router.navigate('/cahier')}
        />
      </RowGroup>
      <LastConfession />
    </ScrollPage>
  );
}

const styles = StyleSheet.create({
  band: { paddingTop: SPACE[5], paddingBottom: SPACE[4] },
});
