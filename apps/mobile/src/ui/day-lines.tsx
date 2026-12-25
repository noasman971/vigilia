import type { LiturgicalClassNumber } from '@vigilia/liturgy-engine';
import { StyleSheet, View } from 'react-native';
import { FACT_SEPARATOR, type ColorLine } from '../liturgy/color-lines';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { FONT, resolveTypeSize } from '../theme/typography';
import { AppText, type TextTone } from './app-text';
import { ColorDot, InlineColorDot } from './color-dot';
import { CLASS_WORDS } from './liturgical-words';

type LineStyle = {
  readonly type?: 'ui' | 'small';
  readonly tone?: TextTone;
  /** Page de titre : ligne au milieu, en graisse de texte. */
  readonly isCentered?: boolean;
};

type ColorLineRowProps = LineStyle & {
  readonly line: ColorLine;
  /** Classe du jour, à la suite de la couleur ; absente si la ligne ne parle que de la messe. */
  readonly classNumber?: LiturgicalClassNumber | null;
  /** Vrai dans un bouton : le nom du bouton dit déjà la couleur, la ligne n'est pas un arrêt de plus. */
  readonly isPartOfButton?: boolean;
};

/** Mots d'une ligne de couleur, à l'écran et pour le lecteur d'écran. */
export function formatColorLine({ text }: ColorLine, classNumber: LiturgicalClassNumber | null = null) {
  if (classNumber === null) return { written: text, spoken: text };
  const { written, spoken } = CLASS_WORDS[classNumber];
  return { written: `${text}${FACT_SEPARATOR}${written}`, spoken: `${text}, ${spoken}` };
}

/** Pastille et mots : « Violet · 2e classe ». Au milieu d'une page de titre, la pastille est dans le texte. */
export function ColorLineRow(props: ColorLineRowProps) {
  const { line, classNumber, type = 'ui', tone = 'ink', isCentered = false, isPartOfButton = false } = props;
  const { shape } = useAppTheme();
  const { lineHeight } = resolveTypeSize(type, shape.fontScale, shape.width);
  const { written, spoken } = formatColorLine(line, classNumber);
  const spokenLine = isPartOfButton ? {} : { accessible: true, accessibilityLabel: spoken };
  const words = { type, tone, numerals: 'lining' as const, ...spokenLine };
  if (isCentered) {
    return (
      <AppText {...words} family={FONT.text} textBreakStrategy="balanced" style={styles.centeredText}>
        <InlineColorDot color={line.color} allowed={line.allowedColor} type={type} />
        {written}
      </AppText>
    );
  }
  return (
    <View style={styles.colorLine}>
      {/* Quand les mots prennent deux lignes, la pastille reste contre la première. */}
      <View style={[styles.dot, { height: lineHeight }]}>
        <ColorDot color={line.color} allowed={line.allowedColor} />
      </View>
      <AppText {...words} family={FONT.textMedium} style={styles.words}>
        {written}
      </AppText>
    </View>
  );
}

type LabelledTitleProps = LineStyle & {
  /** Mots français, deux-points compris : « Mémoire : ». */
  readonly label: string;
  /** Titre latin de la base. */
  readonly title: string;
};

/**
 * Mots français, puis un titre latin : deux textes, pour que le lecteur d'écran change de voix entre les
 * deux. Seul le titre rétrécit : un peu moins de place, et « Mémoire : » se coupait au milieu du mot. Sur une page de
 * titre, un titre trop long passe sous « Mémoire : » : à côté, il laissait ces mots seuls au bord de l'écran.
 */
export function LabelledTitle(props: LabelledTitleProps) {
  const { label, title, type = 'ui', tone = 'ink', isCentered = false } = props;
  const { shape } = useAppTheme();
  const family = isCentered ? FONT.text : FONT.textMedium;
  return (
    <View style={[styles.memory, isCentered && styles.centered, shape.isNarrow && styles.stacked]}>
      <AppText type={type} tone={tone} family={family} style={isCentered && styles.centeredText}>
        {label}
      </AppText>
      <AppText
        type={type}
        tone={tone}
        family={family}
        language="la"
        style={isCentered ? [styles.shrink, styles.centeredText] : styles.words}
      >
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
export function MemoryLines({
  titles,
  untitledCount,
  type = 'ui',
  tone = 'ink',
  isCentered = false,
}: MemoryLinesProps) {
  const style = { type, tone, isCentered };
  return (
    <>
      {titles.map((title) => (
        <LabelledTitle key={title} label="Mémoire :" title={title} {...style} />
      ))}
      {untitledCount > 0 && (
        <AppText
          type={type}
          tone={tone}
          family={isCentered ? FONT.text : FONT.textMedium}
          style={isCentered && styles.centeredText}
        >
          {untitledCount === 1
            ? 'Une mémoire, sans titre dans nos textes.'
            : `${untitledCount} mémoires, sans titre dans nos textes.`}
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  colorLine: { flexDirection: 'row', gap: SPACE[2] },
  centered: { flexWrap: 'wrap', justifyContent: 'center' },
  centeredText: { textAlign: 'center' },
  dot: { justifyContent: 'center' },
  words: { flexGrow: 1, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  memory: { flexDirection: 'row', columnGap: SPACE[1] },
  stacked: { flexDirection: 'column' },
});
