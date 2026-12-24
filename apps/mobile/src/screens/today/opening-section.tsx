import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { CelebrationName } from '../../liturgy/celebration-name';
import { MISSING_PASSAGE_TEXT } from '../../prayer-text/display-blocks';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { resolvePrayerSize } from '../../prayer-text/prayer-size';
import { useSettings } from '../../preferences/settings-context';
import { SourceSheet } from '../../sheets/source-sheet';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { LinkButton } from '../../ui/button';
import { buildOpeningBlock } from './opening-block';
import { nameOpening, type OpeningWords } from './opening-words';
import { isLowScreen, resolveFeastColumn } from './today-sizes';

type OpeningSectionProps = {
  /** `null` : la base ne les a pas. */
  readonly words: OpeningWords | null;
  readonly celebration: CelebrationName;
  /** Rang de la messe montrée, à partir de 1 ; `null` s'il n'y en a qu'une. */
  readonly place: number | null;
  /** Les mots et le bouton de la messe s'ouvrent du même geste. */
  readonly onOpenMass: () => void;
};

/** Premiers mots de la messe, avec leur source : l'introït entier, ou ses deux premières lignes. */
export function OpeningSection({ words, celebration, place, onOpenMass }: OpeningSectionProps) {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  if (words === null) return <AppText type="ui">{MISSING_PASSAGE_TEXT}</AppText>;
  const width = resolveFeastColumn(shape);
  // Grand texte : la page défile de toute façon, rien n'est écourté.
  const isFitted = isLowScreen(shape) && !shape.isNarrow;
  const fit = isFitted ? { width, size: resolvePrayerSize(shape, settings.prayerSize) } : null;
  return (
    <View>
      <OpeningHead words={words} title={nameOpening(words, celebration, place)} />
      <PrayerMetricsProvider columnWidth={width} marginIn={0}>
        {/* Sans arrêt pour le lecteur d'écran : les mots se lisent, puis le bouton de la messe suit. */}
        <Pressable accessible={false} onPress={onOpenMass}>
          <PrayerBlockView block={buildOpeningBlock(words, fit)} />
        </Pressable>
      </PrayerMetricsProvider>
    </View>
  );
}

function OpeningHead({ words, title }: { readonly words: OpeningWords; readonly title: string }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <View style={styles.head}>
      <AppText type="small" family={FONT.textItalic} tone="inkSoft" style={styles.title}>
        {title}
      </AppText>
      <LinkButton
        label="Source"
        accessibilityLabel={`Source : ${title}`}
        onPress={() => setOpen(true)}
        style={styles.source}
      />
      <SourceSheet visible={isOpen} onClose={() => setOpen(false)} sources={words.sources} title={title} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginTop: SPACE[1] },
  title: { flex: 1 },
  source: { alignItems: 'center', marginRight: -SPACE[2], paddingHorizontal: SPACE[2] },
});
