import { StyleSheet, View } from 'react-native';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { FONT, type FontFamily } from '../../theme/typography';
import { AppText, TextSpan, type TextTone } from '../../ui/app-text';
import { raiseDigits } from './raise-digits';
import type { CommentaryBlock, CommentaryPiece } from './commentary-text';

/** Le commentaire est un peu plus petit que le texte sacré. */
const SCALE = { size: 0.95, leading: 1.48 } as const;

const NARROW_NO_BREAK_SPACE = String.fromCharCode(0x202f);

const LOOKS: Readonly<
  Record<Exclude<CommentaryPiece['kind'], 'text'>, { readonly family: FontFamily; readonly tone?: TextTone }>
> = {
  italic: { family: FONT.textItalic },
  lemma: { family: FONT.textMedium, tone: 'rubric' },
  work: { family: FONT.textItalic, tone: 'inkSoft' },
  call: { family: FONT.textSemiBold, tone: 'rubric' },
};

type CommentaryViewProps = {
  readonly blocks: readonly CommentaryBlock[];
  /** Ouvre une note du livre, par son numéro. */
  readonly onCall?: (note: number) => void;
};

/** Alinéas d'un commentaire. */
export function CommentaryView({ blocks, onCall }: CommentaryViewProps) {
  const { settings } = useSettings();
  const size = settings.prayerSize * SCALE.size;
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
          <AppText
            key={index}
            type="ui"
            family={FONT.text}
            style={{ fontSize: size, lineHeight: size * SCALE.leading }}
          >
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
