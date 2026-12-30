import { StyleSheet, View } from 'react-native';
import { SPACE } from '../../theme/tokens';
import { PageText, SectionTitle } from '../../ui/page';
import { RowGroup } from '../../ui/rows';
import { PrayerFold } from '../lectio/prayer-fold';
import { Dialogue } from './dialogue';
import { StagePage, useKeptVerses, VerseCard, type StageProps } from './stage-page';

/** Quelques prières, si les mots manquent. */
const PRAYERS = ['pater', 'ave', 'contr', 'suscipe'];

/** Prier : le dialogue avec le Christ, les versets gardés, puis ses propres mots. */
export function PrayStage({ day, meditation, onStage }: StageProps) {
  const kept = useKeptVerses({ day, meditation });
  return (
    <StagePage stage={2} onStage={onStage}>
      <SectionTitle>Dialogue avec le Christ</SectionTitle>
      <Dialogue text={meditation.dialogue} />
      {kept.length > 0 && <SectionTitle>{kept.length > 1 ? 'Vos versets' : 'Votre verset'}</SectionTitle>}
      {kept.map(({ key, ...verse }) => (
        <VerseCard key={key} {...verse} />
      ))}
      <SectionTitle>Continuez avec vos mots</SectionTitle>
      <PageText>
        Un merci, une demande, un pardon, une louange. Comme on parle à quelqu’un qu’on aime.
      </PageText>
      <View style={styles.prayers}>
        <RowGroup>
          {PRAYERS.map((id) => (
            <PrayerFold key={id} id={id} />
          ))}
        </RowGroup>
      </View>
    </StagePage>
  );
}

const styles = StyleSheet.create({ prayers: { paddingTop: SPACE[4] } });
