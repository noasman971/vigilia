import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText, type TextTone } from './app-text';

type LineStyle = {
  readonly type?: 'ui' | 'small';
  readonly tone?: TextTone;
};

type LabelledTitleProps = LineStyle & {
  /** Mots français, deux-points compris : « Mémoire : ». */
  readonly label: string;
  /** Titre latin de la base. */
  readonly title: string;
};

/**
 * Mots français, puis un titre latin : deux textes, pour que le lecteur d'écran change de voix entre les
 * deux. Seul le titre rétrécit : un peu moins de place, et « Mémoire : » se coupait au milieu du mot.
 */
export function LabelledTitle(props: LabelledTitleProps) {
  const { label, title, type = 'ui', tone = 'ink' } = props;
  const { shape } = useAppTheme();
  return (
    <View style={[styles.memory, shape.isNarrow && styles.stacked]}>
      <AppText type={type} tone={tone} family={FONT.textMedium}>
        {label}
      </AppText>
      <AppText type={type} tone={tone} family={FONT.textMedium} language="la" style={styles.words}>
        {title}
      </AppText>
    </View>
  );
}

type MemoryLinesProps = LineStyle & {
  readonly titles: readonly string[];
  /** Mémoires dites ce jour-là, dont la base n'a pas le titre. */
  readonly untitledCount: number;
};

/** Mémoires du jour. */
export function MemoryLines({ titles, untitledCount, type = 'ui', tone = 'ink' }: MemoryLinesProps) {
  return (
    <>
      {titles.map((title) => (
        <LabelledTitle key={title} label="Mémoire :" title={title} type={type} tone={tone} />
      ))}
      {untitledCount > 0 && (
        <AppText type={type} tone={tone} family={FONT.textMedium}>
          {untitledCount === 1
            ? 'Une mémoire, sans titre dans nos textes.'
            : `${untitledCount} mémoires, sans titre dans nos textes.`}
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  words: { flexGrow: 1, flexShrink: 1 },
  memory: { flexDirection: 'row', columnGap: SPACE[1] },
  stacked: { flexDirection: 'column' },
});
