import { StyleSheet, View } from 'react-native';
import { useDevotions } from '../../companion/use-texts';
import { useToday } from '../../liturgy/use-today';
import { DropCapParagraph } from '../../prayer-text/drop-cap-paragraph';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { RUN_STYLES } from '../../prayer-text/runs';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { capitalize } from '../../ui/liturgical-words';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { findSaintPicture, writeSaintDay } from './saint-pictures';

const SIDE = SPACE[5] + 2;

/** Un saint : son nom, son temps, et sa vie en quelques lignes. */
export function SaintScreen({ day }: { readonly day: string }) {
  const today = useToday();
  const { shape } = useAppTheme();
  const { ink } = useSectionGround('gold');
  const saint = useDevotions()?.saints.find((known) => known.day === day) ?? null;
  const title = day === today.slice(5) ? 'Le saint du jour' : capitalize(writeSaintDay(day));
  return (
    <ScrollPage bottom="alone" header={<PageHeader title={title} />}>
      {saint === null ? (
        <PageText>La vie de ce saint n’est pas dans cette version de l’app.</PageText>
      ) : (
        <>
          <PictureFigure gravure={findSaintPicture(day) ?? 'f-toussaint'} ink={ink} />
          <View style={styles.words}>
            <AppText type="mass" heading>
              {saint.name}
            </AppText>
            <AppText type="small" family={FONT.text} tone="inkSoft">
              {saint.detail}
            </AppText>
            <PrayerMetricsProvider columnWidth={shape.width - 2 * SIDE} marginIn={SIDE}>
              <View style={styles.life}>
                <DropCapParagraph
                  runs={[{ text: saint.life, ...RUN_STYLES.text }]}
                  cap={{ tone: 'dropCap', lines: 2 }}
                />
              </View>
            </PrayerMetricsProvider>
          </View>
        </>
      )}
    </ScrollPage>
  );
}

const styles = StyleSheet.create({
  words: { gap: SPACE[1], paddingHorizontal: SIDE },
  life: { paddingTop: SPACE[3] },
});
