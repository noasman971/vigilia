import { StyleSheet, View } from 'react-native';
import { PrayerWords } from '../../companion/prayer-words';
import { Engraving } from '../../gravures/engraving';
import type { GravureName } from '../../gravures/gravure-names';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { formatLongDate } from '../../ui/liturgical-words';
import { PAGE_MARGIN, SectionTitle } from '../../ui/page';
import { GospelVerses } from './gospel-verses';
import { Prayed, StagePage, type StageProps } from './stage-page';
import { useCollect } from './use-day-lectio';

const EVANGELISTS: Readonly<Record<StageProps['meditation']['gospel']['book'], GravureName>> = {
  mt: 'ev-mt',
  mc: 'ev-mc',
  lc: 'ev-lc',
  jn: 'ev-jn',
};
const PICTURE = { ratio: 1.7, focus: [50, 25] } as const;

/** Lire : l'oraison de la messe, la demande, puis l'évangile. */
export function ReadStage({ date, day, meditation, reference, onStage }: StageProps) {
  const { gospel, ask } = meditation;
  const collect = useCollect(date);
  const { name } = useAppTheme();
  const { ink } = useSectionGround('brown');
  return (
    <StagePage stage={0} onStage={onStage}>
      {collect !== null && (
        <>
          <SectionTitle>Pour commencer</SectionTitle>
          <Prayed
            source={collect.language === 'fr' ? 'Oraison de la messe' : 'Oraison de la messe, en latin'}
          >
            <PrayerWords text={collect.text} language={collect.language} />
          </Prayed>
        </>
      )}
      <SectionTitle>Je demande</SectionTitle>
      <Prayed>
        <PrayerWords text={ask} />
      </Prayed>
      {name !== 'church' && (
        <View style={styles.frame}>
          <Engraving name={EVANGELISTS[gospel.book]} ink={ink} {...PICTURE} style={styles.picture} />
        </View>
      )}
      <View style={styles.titles}>
        <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
          {formatLongDate(date, false)}
        </AppText>
        <AppText type="day" heading style={styles.centered}>
          {reference}
        </AppText>
      </View>
      <GospelVerses date={date} gospel={gospel} kept={day.kept} />
      <AppText type="small" family={FONT.text} tone="inkSoft" style={[styles.centered, styles.advice]}>
        Touchez le verset qui vous arrête, il vous attendra pour la prière.
      </AppText>
    </StagePage>
  );
}

const styles = StyleSheet.create({
  frame: { paddingHorizontal: PAGE_MARGIN, paddingTop: SPACE[6] },
  picture: { borderRadius: RADIUS.card },
  titles: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingTop: SPACE[4], paddingBottom: SPACE[3] },
  centered: { textAlign: 'center' },
  // Plus serrée que le texte : la phrase se coupe en deux lignes égales, sans un mot seul.
  advice: { alignSelf: 'center', maxWidth: '72%', paddingTop: SPACE[4] },
});
