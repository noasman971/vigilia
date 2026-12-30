import { StyleSheet } from 'react-native';
import { useDiary } from '../../companion/use-diary';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useSharedButton } from '../../ui/button-line';
import { PillButton } from '../../ui/pills';
import { useSilence } from '../lectio/use-silence';
import { Vigil } from '../lectio/vigil';
import { useExcerpt } from './meditate-stage';
import { StagePage, useKeptVerses, type StageProps } from './stage-page';

/** Contempler : le silence devant le cierge, avec un seul verset. */
export function ContemplateStage({ day, meditation, onStage }: StageProps) {
  const minutes = useDiary().lectio.silence;
  const silence = useSilence(minutes);
  const button = useSharedButton();
  const [kept] = useKeptVerses({ day, meditation });
  const excerpt = useExcerpt(meditation.reflections[0], meditation.gospel.book);
  const verse = kept?.text ?? excerpt;
  return (
    <StagePage
      stage={3}
      onStage={onStage}
      beside={
        <PillButton
          label={silence.isRunning ? 'Arrêter' : 'Commencer'}
          onPress={silence.isRunning ? silence.stop : silence.start}
          style={button}
        />
      }
    >
      <Vigil silence={silence} minutes={minutes} />
      {verse !== '' && (
        <AppText type="ui" family={FONT.textItalic} style={styles.verse}>
          {`« ${verse} »`}
        </AppText>
      )}
    </StagePage>
  );
}

const styles = StyleSheet.create({
  verse: { textAlign: 'center', paddingHorizontal: SPACE[5], paddingTop: SPACE[4] },
});
