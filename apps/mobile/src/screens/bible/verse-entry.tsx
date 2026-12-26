import { Fragment } from 'react';
import { StyleSheet } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText, TextSpan } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';
import type { HighlightColor } from './bible-notes';
import { describeHighlight } from './highlight-paint';

/** Trait de couleur au bord d'un verset surligné. */
const EDGE = 5;

type VerseEntryProps = {
  readonly reference: string;
  /** Latin de la base ; un mot trouvé est plus gras. Rien pour un signet. */
  readonly words?: readonly { readonly text: string; readonly isMatch: boolean }[];
  /** Quelques mots à la place du latin, « Psaume entier ». */
  readonly text?: string;
  readonly note?: string;
  readonly color?: HighlightColor;
  readonly onPress: () => void;
};

/** Verset d'une liste, sans carte : sa référence, son texte, et la note du lecteur. */
export function VerseEntry({ reference, words, text, note, color, onPress }: VerseEntryProps) {
  const { name, colors } = useAppTheme();
  const edge =
    color === undefined ? null : { borderLeftWidth: EDGE, borderLeftColor: describeHighlight(color, name) };
  return (
    <Touchable onPress={onPress} style={[styles.entry, { borderTopColor: colors.hairline }, edge]}>
      <AppText type="label">{reference}</AppText>
      {words !== undefined && (
        <AppText type="ui" family={FONT.text} language="la">
          {words.map((word, index) => (
            <Fragment key={index}>
              {word.isMatch ? <TextSpan family={FONT.textSemiBold}>{word.text}</TextSpan> : word.text}
            </Fragment>
          ))}
        </AppText>
      )}
      {text !== undefined && (
        <AppText type="ui" family={FONT.text}>
          {text}
        </AppText>
      )}
      {note !== undefined && (
        <AppText type="small" family={FONT.textItalic} tone="inkSoft">
          {note}
        </AppText>
      )}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  entry: {
    gap: 2,
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[3],
    borderTopWidth: STROKE.hair,
  },
});
