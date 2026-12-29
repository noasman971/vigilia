import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, STROKE, TARGET } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { formatColorName, formatLongDate } from '../../ui/liturgical-words';
import { Touchable } from '../../ui/touchable';
import { describeDayPaint } from './day-paint';
import type { CardDay } from './use-card-days';

/** Pastille d'un jour ; elle rapetisse avec sa case, l'anneau du jour choisi compris. */
const DOT_SIZE = 35;
const RING_GAP = 2;
const RING = STROKE.medium + RING_GAP;
/** Corps du quantième, en part de la pastille, au plus. */
const LARGEST_NUMBER = 0.52;
const NUMBER_SIZE = 14;
const NUMBER_LEADING = 1.25;

type CardDayButtonProps = {
  readonly date: string;
  /** `undefined` : pas encore calculé. */
  readonly day: CardDay | undefined;
  readonly cellWidth: number;
  readonly isToday: boolean;
  readonly isChosen: boolean;
  /** Vrai : un jour du mois voisin, pâli. */
  readonly isOutside: boolean;
  readonly onChoose: () => void;
};

/** Un jour de la carte : son quantième sur la couleur du jour. */
export function CardDayButton(props: CardDayButtonProps) {
  const { date, day, cellWidth, isToday, isChosen, isOutside, onChoose } = props;
  const { name, colors, shape } = useAppTheme();
  const color = day?.color ?? null;
  const paint = describeDayPaint(color, name, colors, isOutside);
  const side = Math.min(DOT_SIZE, cellWidth - 2 * RING);
  const fontSize = Math.min(NUMBER_SIZE * shape.fontScale, side * LARGEST_NUMBER);
  const spoken = [
    isToday ? 'Aujourd’hui' : '',
    formatLongDate(date, false),
    day?.title ?? '',
    color === null ? '' : formatColorName(color).toLowerCase(),
  ];
  return (
    <Touchable
      accessibilityLabel={spoken.filter((words) => words !== '').join(', ')}
      accessibilityState={{ selected: isChosen, busy: day === undefined }}
      onPress={onChoose}
      style={styles.cell}
    >
      <View style={[styles.ring, { borderColor: isChosen ? colors.rubric : 'transparent' }]}>
        <View
          style={[
            styles.dot,
            {
              width: side,
              height: side,
              backgroundColor: paint.ground,
              borderColor: paint.contour,
            },
          ]}
        >
          <AppText
            type="label"
            numerals="lining"
            style={{ fontSize, lineHeight: fontSize * NUMBER_LEADING, color: paint.ink }}
          >
            {String(Number(date.slice(8)))}
          </AppText>
        </View>
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, minWidth: 0, minHeight: TARGET.minimum, alignItems: 'center' },
  ring: { padding: RING_GAP, borderWidth: STROKE.medium, borderRadius: RADIUS.round },
  dot: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.round,
  },
});
