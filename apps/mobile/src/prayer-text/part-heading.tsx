import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { NATURE_WORDS, type DisplayBlockOf, type PartNature } from './display-blocks';
import { LegendText } from './legend-text';
import { NatureWord } from './nature-word';
import { PrayerBlock } from './prayer-block';
import { selectTitleFamily } from './title-family';

/** Titre d'une partie, en dp à 100 % ; au plus 11 % de la largeur sur un téléphone. */
const TITLE = { size: 28, tabletSize: 33, widthShare: 0.11, leading: 1.1 } as const;
/** Filet au-dessus d'un titre : court, sauf devant le Canon. */
const RULE_WIDTH = 72;
/** Un trait fort, un blanc, un trait fin. */
const DOUBLE_RULE_HEIGHT = 5;
/** Blanc d'un demi-cadratin (U+2002) entre le nom latin et l'origine. */
const EN_SPACE = String.fromCharCode(0x2002);

type PartHeadingProps = { readonly block: DisplayBlockOf<'partTitle'> };

/** Titre d'une partie : filet, titre au milieu, nom latin et origine dessous. */
export function PartHeading({ block }: PartHeadingProps) {
  const { name: themeName, colors, shape } = useAppTheme();
  const { title, titleLanguage, latinTitle, nature, isCanon, signLegend, spoken } = block;
  const size = (shape.isTablet ? TITLE.tabletSize : TITLE.size) * shape.fontScale;
  const fontSize = shape.isTablet ? size : Math.min(size, shape.width * TITLE.widthShare);
  return (
    <PrayerBlock
      spoken={spoken}
      language={titleLanguage}
      isHeading
      style={isCanon ? styles.canon : styles.part}
    >
      <HeadingRule isDouble={isCanon || nature === 'proper'} isWide={isCanon} />
      <Text
        // Une vue neuve à chaque thème : voir `AppText`.
        key={themeName}
        allowFontScaling={false}
        textBreakStrategy="balanced"
        style={[
          styles.title,
          {
            color: colors.ink,
            fontFamily: selectTitleFamily(title),
            fontSize,
            lineHeight: fontSize * TITLE.leading,
          },
        ]}
      >
        {title}
      </Text>
      <Subtitle latinTitle={latinTitle} nature={nature} />
      {signLegend !== null && <LegendText text={signLegend} style={styles.legend} />}
    </PrayerBlock>
  );
}

function HeadingRule({ isDouble, isWide }: { readonly isDouble: boolean; readonly isWide: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.rule,
        isDouble ? [styles.double, { borderColor: colors.ink }] : { borderColor: colors.hairline },
        isWide && styles.wide,
      ]}
    />
  );
}

type SubtitleProps = { readonly latinTitle: string | null; readonly nature: PartNature };

/** Une seule phrase, sur toute la largeur : une case faite à la mesure d'un texte le laisse se couper (`AppText`). */
function Subtitle({ latinTitle, nature }: SubtitleProps) {
  if (latinTitle === null && nature === 'ordinary') return null;
  return (
    <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.subtitle}>
      {latinTitle !== null && (
        <AppText type="small" family={FONT.textItalic} tone="inkSoft" language="la">
          {latinTitle}
        </AppText>
      )}
      {latinTitle !== null && nature !== 'ordinary' && EN_SPACE}
      {nature === 'proper' && <NatureWord nature="proper" />}
      {nature === 'mixed' && NATURE_WORDS.mixed}
    </AppText>
  );
}

const styles = StyleSheet.create({
  part: { paddingTop: SPACE[12], paddingBottom: SPACE[3] },
  canon: { paddingTop: SPACE[24], paddingBottom: SPACE[6] },
  rule: { alignSelf: 'center', width: RULE_WIDTH, borderTopWidth: STROKE.hair, marginBottom: SPACE[4] },
  double: {
    height: DOUBLE_RULE_HEIGHT,
    borderTopWidth: STROKE.medium,
    borderBottomWidth: STROKE.hair,
  },
  wide: { width: '100%', marginBottom: SPACE[8] },
  title: { textAlign: 'center', includeFontPadding: false, overflow: 'visible' },
  subtitle: { textAlign: 'center' },
  legend: { marginTop: SPACE[2] },
});
