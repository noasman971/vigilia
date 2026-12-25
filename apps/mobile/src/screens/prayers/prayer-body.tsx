import { StyleSheet, View } from 'react-native';
import { useContentState } from '../../content/content-context';
import type { Prayer } from '../../devotions/prayer-catalogue';
import { readPrayer } from '../../devotions/read-prayer';
import { buildDisplayBlocks, type DisplayBlock } from '../../prayer-text/display-blocks';
import { LegendText } from '../../prayer-text/legend-text';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { writeSignLegend } from '../../prayer-text/sign-legend';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';

type PrayerBodyProps = {
  readonly prayers: readonly Prayer[];
  /** Vrai : chaque prière porte son nom. Faux : la page le dit déjà. */
  readonly hasTitles: boolean;
};

/** Texte d'une ou de plusieurs prières, lu dans la base, avec une seule légende des signes. */
export function PrayerBody({ prayers, hasTitles }: PrayerBodyProps) {
  const texts = usePrayerBlocks(prayers);
  const legend = writeSignLegend(texts.flatMap(({ blocks }) => blocks));
  return (
    <>
      {legend !== null && <LegendText text={legend} style={styles.legend} />}
      {texts.map(({ prayer, blocks }) => (
        <View key={prayer.id}>
          {hasTitles && (
            <AppText type="part" heading style={styles.title}>
              {prayer.title}
            </AppText>
          )}
          {blocks.map((block) => (
            <PrayerBlockView key={block.id} block={block} />
          ))}
        </View>
      ))}
    </>
  );
}

type PrayerBlocks = { readonly prayer: Prayer; readonly blocks: readonly DisplayBlock[] };

/** Blocs à dessiner de chaque prière. Un texte absent de la base devient un bloc qui le dit. */
function usePrayerBlocks(prayers: readonly Prayer[]): readonly PrayerBlocks[] {
  const { state } = useContentState();
  const { settings } = useSettings();
  if (state.status !== 'ready') throw new Error('Prière : la base de contenu n’est pas prête.');
  const { texts } = state.content;
  return prayers.map((prayer) => ({
    prayer,
    blocks: readPrayer(prayer, texts).flatMap((part) => buildDisplayBlocks(part, settings)),
  }));
}

const styles = StyleSheet.create({
  legend: { marginBottom: SPACE[3] },
  title: { marginTop: SPACE[8], marginBottom: SPACE[2] },
});
