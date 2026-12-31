import { StyleSheet, View } from 'react-native';
import { LegendText } from '../../prayer-text/legend-text';
import type { DisplayBlock } from '../../prayer-text/display-blocks';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { writeSignLegend } from '../../prayer-text/sign-legend';
import type { AppSettings } from '../../preferences/settings';
import { useReadingColumn } from '../../reading/use-reading-column';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import type { CompanionBlock, FrenchForm } from '../mass/accompany';
import { CompanionBlockView } from '../mass/companion-block-view';
import { readFrenchWords } from '../mass/companion-text';
import { nameGospelBlock, splitGospelLines } from './gospel-listening';
import type { GospelFrench } from './use-gospel-french';

/** Blanc au-dessus d'un texte français, en part de son corps. */
const FRENCH_SPACE_EM = 0.3;

type GospelWordsProps = {
  readonly blocks: readonly DisplayBlock[];
  readonly french: GospelFrench | null;
  /** « Saint Luc 2, 33-40 » ; `null` si la référence ne se lit pas. */
  readonly reference: string | null;
  readonly language: AppSettings['language'];
};

/**
 * L'évangile dans la langue choisie : le latin comme à la messe, avec son annonce et sa lettrine. Sans français, en latin. Sa
 * référence française est au-dessus du français ou, s'il n'est pas montré, du latin.
 */
export function GospelWords({ blocks, french, reference, language }: GospelWordsProps) {
  const { paddingLeft, paddingRight, columnWidth, marginIn } = useReadingColumn();
  const shownFrench = language === 'latin' ? null : french;
  const showsLatin = shownFrench === null || language !== 'french';
  const legend = showsLatin ? writeSignLegend(blocks) : null;
  return (
    <View style={{ paddingLeft, paddingRight }}>
      <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
        {shownFrench === null && reference !== null && <GospelOrigin words={reference} />}
        {legend !== null && <LegendText text={legend} style={styles.legend} />}
        {showsLatin && blocks.map((block) => <PrayerBlockView key={block.id} block={block} />)}
        {shownFrench !== null && (
          <FrenchGospel french={shownFrench} reference={reference} isAlone={!showsLatin} />
        )}
      </PrayerMetricsProvider>
    </View>
  );
}

type FrenchGospelProps = Pick<GospelWordsProps, 'reference'> & {
  readonly french: GospelFrench;
  /** Vrai : le latin n'est pas montré. */
  readonly isAlone: boolean;
};

/** Le français, sous sa référence et le nom de sa Bible : « Saint Luc 2, 33-40 (Bible Fillion) ». */
function FrenchGospel({ french, reference, isAlone }: FrenchGospelProps) {
  const { announcement, paragraphs, bible } = french;
  const origin = [reference, bible === null ? null : `(${bible.name})`].filter((words) => words !== null);
  return (
    <View style={!isAlone && styles.french}>
      {origin.length > 0 && <GospelOrigin words={origin.join(' ')} />}
      {announcement.length > 0 && (
        <CompanionBlockView block={createFrenchBlock('text', announcement, isAlone)} />
      )}
      <CompanionBlockView block={createFrenchBlock('cap', paragraphs, isAlone)} />
    </View>
  );
}

const GospelOrigin = ({ words }: { readonly words: string }) => (
  <AppText type="small" family={FONT.text} tone="inkSoft" numerals="oldstyle">
    {words}
  </AppText>
);

const createFrenchBlock = (
  form: FrenchForm,
  paragraphs: readonly string[],
  isAlone: boolean,
): CompanionBlock => ({
  ...{ id: nameGospelBlock(form), partId: 'gospel', isPartTitle: false, kind: 'french', form, sign: null },
  ...{ paragraphs: splitGospelLines(paragraphs), isAlone, spaceBefore: FRENCH_SPACE_EM },
  spoken: paragraphs.map(readFrenchWords).join(' '),
});

const styles = StyleSheet.create({
  legend: { marginBottom: SPACE[3] },
  french: { marginTop: SPACE[5] },
});
