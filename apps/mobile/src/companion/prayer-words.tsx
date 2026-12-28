import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSettings } from '../preferences/settings-context';
import { resolvePrayerSize } from '../prayer-text/prayer-size';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText, TextSpan } from '../ui/app-text';
import { SETTING_TEXT_SCALE } from './text-scale';

/** Interlignes de la maquette, en part du normal. */
const LINE_SPACE = { tight: 0.88, normal: 1, wide: 1.22 } as const;

const SIGNS = /(℣\.?|℟\.?|✠)/u;

/** ℣, ℟ et ✠ en rouge ; ✠ n'est que dans la police des signes. */
function withSigns(text: string) {
  return text.split(SIGNS).map((piece, index) =>
    SIGNS.test(piece) ? (
      <TextSpan key={index} tone="rubric" family={piece === '✠' ? FONT.signs : FONT.text}>
        {piece}
      </TextSpan>
    ) : (
      <Fragment key={index}>{piece}</Fragment>
    ),
  );
}

/** Chaque verset et chaque « Orémus » commence une ligne. */
const breakLines = (text: string): string =>
  text
    .replace(/\s*([℣℟]\.)/gu, '\n$1')
    .replace(/\s*(Orémus\.|Prions\.)\s*/gu, '\n$1 ')
    .trim();

/** Texte de prière à la taille du réglage, agrandie comme le téléphone le demande. */
export function PrayerWords({
  text,
  language = 'fr',
  isSoft = false,
  isItalic = false,
}: {
  readonly text: string;
  readonly language?: 'fr' | 'la';
  readonly isSoft?: boolean;
  readonly isItalic?: boolean;
}) {
  const { settings } = useSettings();
  const { shape } = useAppTheme();
  const size = resolvePrayerSize(shape, settings.prayerSize) * (isSoft ? SETTING_TEXT_SCALE.soft : 1);
  return (
    <AppText
      type="ui"
      family={isItalic ? FONT.textItalic : FONT.text}
      language={language}
      tone={isSoft ? 'inkSoft' : 'ink'}
      style={{ fontSize: size, lineHeight: size * SETTING_TEXT_SCALE.leading * LINE_SPACE[settings.leading] }}
    >
      {withSigns(breakLines(text))}
    </AppText>
  );
}

/** Prière en latin, en français, ou les deux, selon le réglage. Un texte absent laisse la place à l'autre. */
export function TwoTongues({ latin, french }: { readonly latin: string; readonly french: string }) {
  const { language } = useSettings().settings;
  const showsLatin = latin !== '' && (language !== 'french' || french === '');
  const showsFrench = french !== '' && (language !== 'latin' || latin === '');
  return (
    <View style={styles.pair}>
      {showsLatin && <PrayerWords text={latin} language="la" />}
      {showsFrench && <PrayerWords text={french} isSoft={showsLatin} />}
    </View>
  );
}

const styles = StyleSheet.create({ pair: { gap: SPACE[2] } });
