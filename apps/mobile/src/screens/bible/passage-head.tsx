/** Haut de la feuille d'un commentaire : le passage d'avant et d'après, puis les versets expliqués. */
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText, TextSpan } from '../../ui/app-text';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { useCommentarySize } from './commentary-view';
import type { CommentaryPassage } from './commentators';
import type { ReadVerse } from './shelf';

/** Versets cités d'abord : les citations des Pères commencent plus haut dans la feuille. */
const FIRST_QUOTED = 2;

type PassageLineProps = {
  readonly passage: CommentaryPassage;
  /** « La Chaîne d'or commente ensemble les versets 1 à 3 : 28 citations. » */
  readonly sentence: string;
  readonly onShow: (verse: number) => void;
};

/** Ce que ce commentateur explique ici, entre deux flèches : le passage commenté d'avant, et celui d'après. */
export function PassageLine({ passage, sentence, onShow }: PassageLineProps) {
  const { previous, next } = passage;
  return (
    <View style={styles.line}>
      <View style={styles.arrow}>
        {previous !== null && (
          <RoundButton
            icon="left"
            label={`Commentaire d’avant, verset ${previous}`}
            onPress={() => onShow(previous)}
          />
        )}
      </View>
      <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.sentence}>
        {sentence}
      </AppText>
      <View style={styles.arrow}>
        {next !== null && (
          <RoundButton
            icon="right"
            label={`Commentaire d’après, verset ${next}`}
            onPress={() => onShow(next)}
          />
        )}
      </View>
    </View>
  );
}

/** Versets expliqués, en italique dans un cadre. Un long passage n'en montre que les premiers, puis tous à la demande. */
export function Quotation({ verses }: { readonly verses: readonly ReadVerse[] }) {
  const { colors } = useAppTheme();
  const size = useCommentarySize();
  const [isWhole, setWhole] = useState(false);
  // Un seul verset de plus prendrait moins de place que le bouton qui le montre.
  const isCut = !isWhole && verses.length > FIRST_QUOTED + 1;
  const shown = isCut ? verses.slice(0, FIRST_QUOTED) : verses;
  const pieces: ReactNode[] = shown.flatMap(({ number, text }) => [
    <TextSpan key={number} tone="rubric" family={FONT.text}>{`${number} `}</TextSpan>,
    `${text} `,
  ]);
  return (
    <View style={[styles.quotation, { borderColor: colors.hairline }]}>
      <AppText type="ui" family={FONT.textItalic} style={size}>
        {pieces}
      </AppText>
      {isCut && (
        <Touchable onPress={() => setWhole(true)}>
          <AppText type="label" family={FONT.touch} tone="inkSoft">
            {`Lire les ${verses.length} versets`}
          </AppText>
        </Touchable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Les flèches vont jusqu'aux marges de la feuille.
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE[1], marginHorizontal: -SPACE[2] },
  arrow: { width: 48 },
  sentence: { flexGrow: 1, flexShrink: 1, flexBasis: 0, textAlign: 'center' },
  quotation: {
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.card,
  },
});
