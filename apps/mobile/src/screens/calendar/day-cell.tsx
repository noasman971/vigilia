import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { ColorView } from '../../liturgy/day-view';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { ColorDot } from '../../ui/color-dot';
import { COLOR_NAMES, formatLongDate } from '../../ui/liturgical-words';
import { Touchable } from '../../ui/touchable';
import type { CalendarDay } from './calendar-days';
import { computeCellSizes } from './calendar-sizes';
import { describeDayForReader } from './day-words';

const CELL_HEIGHT = { phone: 62, tablet: 88 } as const;
/** Pastille d'une case ; plus grande en deux moitiés, pour que les deux couleurs se voient. */
const DOT_SIZE = 11;
const DOUBLE_DOT_SIZE = 17;
const NUMBER_LEADING = 1.1;
const COLOR_LEADING = 1.15;

type DayCellProps = {
  readonly date: string;
  /** `null` : pas encore calculé. */
  readonly day: CalendarDay | null;
  readonly today: string;
  readonly isChosen: boolean;
  readonly onChoose: () => void;
};

/**
 * Une case du mois : numéro, pastille, nom de la couleur. La 1re classe est encadrée et grasse, la 2e
 * grasse, aujourd'hui souligné, le jour choisi marqué d'un trait en haut : jamais la couleur seule.
 */
export function DayCell({ date, day, today, isChosen, onChoose }: DayCellProps) {
  const { colors, shape } = useAppTheme();
  const { numberSize } = computeCellSizes(shape);
  const classNumber = day?.view?.classNumber ?? null;
  const color = day?.view?.color ?? null;
  const cell: ViewStyle = {
    minHeight: shape.isTablet ? CELL_HEIGHT.tablet : CELL_HEIGHT.phone,
    justifyContent: shape.isTablet ? 'center' : 'flex-start',
    borderColor: classNumber === 1 ? colors.contour : 'transparent',
    ...(isChosen ? { backgroundColor: colors.selected } : {}),
  };
  return (
    <Touchable
      accessibilityLabel={day === null ? formatLongDate(date, false) : describeDayForReader(day, today)}
      accessibilityState={{ selected: isChosen, busy: day === null }}
      onPress={onChoose}
      style={[styles.cell, cell]}
    >
      <View style={date === today && [styles.today, { borderColor: colors.ink }]}>
        <AppText
          type="block"
          family={classNumber === 1 || classNumber === 2 ? FONT.titleBold : FONT.titleMedium}
          numerals="lining"
          style={{ fontSize: numberSize, lineHeight: numberSize * NUMBER_LEADING }}
        >
          {String(Number(date.slice(8)))}
        </AppText>
      </View>
      {color !== null && <CellColor color={color} isChosen={isChosen} />}
      {isChosen && <View style={[styles.chosen, { backgroundColor: colors.ink }]} />}
    </Touchable>
  );
}

/** Pastille et nom de la couleur ; « ou rose » passe à la ligne. */
function CellColor({ color, isChosen }: { readonly color: ColorView; readonly isChosen: boolean }) {
  const { shape } = useAppTheme();
  const { colorSize } = computeCellSizes(shape);
  const { allowedColor } = color;
  const name = COLOR_NAMES[color.color];
  return (
    <>
      <View style={styles.dot}>
        <ColorDot
          color={color.color}
          allowed={allowedColor}
          size={allowedColor === null ? DOT_SIZE : DOUBLE_DOT_SIZE}
        />
      </View>
      <AppText
        type="small"
        tone={isChosen ? 'ink' : 'inkSoft'}
        style={[styles.colorName, { fontSize: colorSize, lineHeight: colorSize * COLOR_LEADING }]}
      >
        {allowedColor === null ? name : `${name}\nou ${COLOR_NAMES[allowedColor]}`}
      </AppText>
    </>
  );
}

const styles = StyleSheet.create({
  cell: {
    // Un septième de la largeur : 44,5 dp sur l'écran le plus étroit (320 dp).
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingVertical: SPACE[1],
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.medium,
  },
  // Le fond seul ne se voit presque pas (1,27:1 dans « Église »). Le trait tient dans la marge du haut, que toute
  // case a : rien ne bouge au toucher. Il s'arrête avant les coins ronds.
  chosen: { position: 'absolute', top: 0, left: SPACE[2], right: SPACE[2], height: STROKE.strong },
  today: { borderBottomWidth: STROKE.medium, paddingHorizontal: STROKE.strong },
  dot: { marginVertical: STROKE.medium },
  colorName: { textAlign: 'center' },
});
