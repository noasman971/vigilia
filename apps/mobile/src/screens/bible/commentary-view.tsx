import { StyleSheet, View, type TextStyle } from 'react-native';
import { resolvePrayerSize } from '../../prayer-text/prayer-size';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT, type FontFamily } from '../../theme/typography';
import { AppText, TextSpan, type TextTone } from '../../ui/app-text';
import { raiseDigits } from './raise-digits';
import type { CommentaryBlock, CommentaryPiece } from './commentary-text';

/** Le commentaire est un peu plus petit que le texte sacré. */
const SCALE = { size: 0.95, leading: 1.48 } as const;

/** Corps et interligne d'un commentaire : le réglage de l'app et celui du téléphone, comme pour le texte lu. */
export function useCommentarySize(): Required<Pick<TextStyle, 'fontSize' | 'lineHeight'>> {
  const { settings } = useSettings();
  const { shape } = useAppTheme();
  const fontSize = resolvePrayerSize(shape, settings.prayerSize) * SCALE.size;
  return { fontSize, lineHeight: fontSize * SCALE.leading };
}

const NARROW_NO_BREAK_SPACE = String.fromCharCode(0x202f);

const LOOKS: Readonly<
  Record<Exclude<CommentaryPiece['kind'], 'text'>, { readonly family: FontFamily; readonly tone?: TextTone }>
> = {
  italic: { family: FONT.textItalic },
  lemma: { family: FONT.textMedium, tone: 'rubric' },
  call: { family: FONT.textSemiBold, tone: 'rubric' },
};

type CommentaryViewProps = {
  readonly blocks: readonly CommentaryBlock[];
  /** Ouvre une note du livre, par son numéro. */
  readonly onCall?: (note: number) => void;
};

/** Alinéas d'un commentaire. */
export function CommentaryView({ blocks, onCall }: CommentaryViewProps) {
  const size = useCommentarySize();
  const drawPiece = ({ kind, text }: CommentaryPiece, place: number) => {
    if (kind === 'text') return text;
    if (kind !== 'call') {
      return (
        <TextSpan key={place} {...LOOKS[kind]}>
          {text}
        </TextSpan>
      );
    }
    const note = Number(text);
    // Un appel reste collé au mot qu'il suit.
    return (
      <TextSpan
        key={place}
        {...LOOKS.call}
        onPress={onCall && (() => onCall(note))}
        accessibilityLabel={`Note ${text}`}
      >
        {`${NARROW_NO_BREAK_SPACE}${raiseDigits(note)}`}
      </TextSpan>
    );
  };
  return (
    <View style={styles.blocks}>
      {blocks.map(({ isHeading, pieces }, index) =>
        isHeading ? (
          <AppText key={index} type="label" family={FONT.titleSemiBold} heading style={styles.heading}>
            {pieces.map((piece, place) => (piece.kind === 'call' ? drawPiece(piece, place) : piece.text))}
          </AppText>
        ) : (
          <AppText key={index} type="ui" family={FONT.text} style={size}>
            {pieces.map(drawPiece)}
          </AppText>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: SPACE[3] },
  heading: { paddingTop: SPACE[4] },
});
