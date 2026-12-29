/** Icônes de commentaire : dans le texte après un verset, ou dans la marge quand chaque verset a sa ligne. */
import { StyleSheet, Text } from 'react-native';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { toStyleSize } from '../../prayer-text/prayer-size';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import { BUBBLE, measureBubble } from './chapter-flow-runs';
import { describeMark, type CommentMark } from './comment-marks';

type CommentIconProps = {
  readonly mark: CommentMark;
  /** Reçoit le premier verset du passage. */
  readonly onComment: (verse: number) => void;
};

/** Bulle posée dans le texte. Elle est plus petite qu'un doigt : la touche dépasse le dessin, sur 44 points au moins. */
export function CommentBubble({ mark, onComment }: CommentIconProps) {
  const { colors } = useAppTheme();
  const metrics = usePrayerMetrics();
  const { size } = metrics;
  const width = size * measureBubble(mark.count);
  const height = size * BUBBLE.icon;
  const slop = (side: number) => Math.max(0, Math.ceil((TARGET.minimum - side) / 2));
  return (
    <Touchable
      accessibilityLabel={describeMark(mark)}
      hitSlop={{ top: slop(height), bottom: slop(height), left: slop(width), right: slop(width) }}
      onPress={() => onComment(mark.first)}
      style={[styles.bubble, { width, height, minWidth: width, minHeight: height, gap: size * BUBBLE.gap }]}
    >
      <Icon name="note" size={height} color={colors.rubric} />
      {mark.count > 0 && (
        <Text
          allowFontScaling={false}
          style={[
            styles.count,
            {
              color: colors.inkSoft,
              fontSize: toStyleSize(size * BUBBLE.digits, metrics),
              lineHeight: toStyleSize(height, metrics),
            },
          ]}
        >
          {mark.count}
        </Text>
      )}
    </Touchable>
  );
}

/** Marge de la page, où tient l'icône : elle ne couvre pas le texte. Elle garde sa taille quand le texte grandit. */
export const MARGIN = { width: SPACE[6], icon: 17, digits: 11.5 } as const;
/** La touche déborde un peu sur la fin de la première ligne. */
const MARGIN_SLOP = { left: TARGET.minimum - MARGIN.width, right: 0, top: 0, bottom: 0 } as const;

/** Icône dans la marge de droite, à la hauteur de la première ligne ; son nombre dessous. */
export function MarginComment({
  mark,
  onComment,
  top,
}: CommentIconProps & {
  /** Haut de l'icône : plus bas si le verset a déjà le signe d'une note. */
  readonly top: number;
}) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={describeMark(mark)}
      hitSlop={MARGIN_SLOP}
      onPress={() => onComment(mark.first)}
      style={[styles.margin, { paddingTop: top }]}
    >
      <Icon name="note" size={MARGIN.icon} color={colors.rubric} />
      {mark.count > 0 && (
        <Text allowFontScaling={false} style={[styles.count, styles.marginCount, { color: colors.inkSoft }]}>
          {mark.count}
        </Text>
      )}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  bubble: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: FONT.touch, includeFontPadding: false },
  margin: {
    position: 'absolute',
    top: 0,
    right: -MARGIN.width,
    width: MARGIN.width,
    minWidth: MARGIN.width,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  marginCount: { fontSize: MARGIN.digits, lineHeight: MARGIN.digits * 1.25 },
});
