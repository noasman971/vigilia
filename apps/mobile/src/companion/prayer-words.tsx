import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSettings } from '../preferences/settings-context';
import { resolvePrayerSize } from '../prayer-text/prayer-size';
import type { Sentence } from '../books/sentences';
import { findReadSentence } from '../listening/spoken-text';
import { useFollowedView, useReadKey } from '../listening/read-aloud-context';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText, TextSpan } from '../ui/app-text';
import { breakPrayerLines, chooseTongues, type Tongues } from './tongues';
import { SETTING_TEXT_SCALE } from './text-scale';

/** Interlignes de la maquette, en part du normal. */
const LINE_SPACE = { tight: 0.88, normal: 1, wide: 1.22 } as const;

const SIGNS = /(℣\.?|℟\.?|✠)/u;

/** ℣, ℟ et ✠ en rouge ; ✠ n'est que dans la police des signes. */
function withSigns(text: string): ReactNode {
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

/** La phrase que la voix lit, sur le fond d'un élément choisi. */
function withReadSentence(text: string, sentence: Sentence | null, ground: string): ReactNode {
  if (sentence === null) return withSigns(text);
  const { start, end } = sentence;
  return (
    <>
      {withSigns(text.slice(0, start))}
      <TextSpan tone="ink" style={{ backgroundColor: ground }}>
        {withSigns(text.slice(start, end))}
      </TextSpan>
      {withSigns(text.slice(end))}
    </>
  );
}

/** Texte de prière à la taille du réglage, agrandie comme le téléphone le demande. */
export function PrayerWords({
  text,
  language = 'fr',
  isSoft = false,
  isItalic = false,
  place,
}: {
  readonly text: string;
  readonly language?: 'fr' | 'la';
  readonly isSoft?: boolean;
  readonly isItalic?: boolean;
  /** Nom de ce texte dans sa page, si elle s'écoute (`listTextUnits`). */
  readonly place?: string;
}) {
  const { settings } = useSettings();
  const { shape, colors } = useAppTheme();
  const shown = breakPrayerLines(text);
  const readKey = useReadKey();
  const sentence = place === undefined ? null : findReadSentence(readKey, place);
  const view = useFollowedView(sentence === null ? null : sentence.start / shown.length);
  const size = resolvePrayerSize(shape, settings.prayerSize) * (isSoft ? SETTING_TEXT_SCALE.soft : 1);
  return (
    <AppText
      // Repeint à sa place, un texte se coupe à sa boîte : une vue neuve (voir `AppText`).
      key={sentence?.start ?? 'silent'}
      ref={view}
      type="ui"
      family={isItalic ? FONT.textItalic : FONT.text}
      language={language}
      tone={isSoft ? 'inkSoft' : 'ink'}
      style={{ fontSize: size, lineHeight: size * SETTING_TEXT_SCALE.leading * LINE_SPACE[settings.leading] }}
    >
      {withReadSentence(shown, sentence, colors.selected)}
    </AppText>
  );
}

type TwoTonguesProps = Tongues & {
  /** Nom de la prière dans sa page, si elle s'écoute. */
  readonly place?: string;
};

/** Prière en latin, en français, ou les deux, selon le réglage. Un texte absent laisse la place à l'autre. */
export function TwoTongues({ latin, french, place }: TwoTonguesProps) {
  const { settings } = useSettings();
  const { showsLatin, showsFrench } = chooseTongues({ latin, french }, settings.language);
  // Un seul des deux se lit : le même nom vaut pour l'un comme pour l'autre.
  return (
    <View style={styles.pair}>
      {showsLatin && <PrayerWords text={latin} language="la" place={showsFrench ? undefined : place} />}
      {showsFrench && <PrayerWords text={french} isSoft={showsLatin} place={place} />}
    </View>
  );
}

const styles = StyleSheet.create({ pair: { gap: SPACE[2] } });
