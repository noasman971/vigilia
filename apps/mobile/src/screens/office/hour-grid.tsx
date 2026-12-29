import { OFFICE_HOURS, type OfficeHour } from '@vigilia/liturgy-engine';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { usePhoneHour, useToday } from '../../liturgy/use-today';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';
import { useHourChoice } from './hour-choice';
import type { HourAddress } from './hour-place';
import {
  computeCellWidth,
  countHourColumns,
  GRID_GAP,
  HOUR_NAME_TYPE,
  NOW_TYPE,
  NOW_WORD,
} from './hour-sizes';
import { findHourOfMoment, nameHour } from './hours';

type HourGridProps = {
  readonly shown: HourAddress;
  /** Largeur de la grille, en dp. */
  readonly width: number;
};

/** Les huit heures du jour, chacune sur son panneau ; l'heure montrée est pleine. */
export function HourGrid({ shown, width }: HourGridProps) {
  const { shape } = useAppTheme();
  const today = useToday();
  const hourOfMoment = findHourOfMoment(usePhoneHour());
  const cellWidth = computeCellWidth(width, countHourColumns(shape, width, PixelRatio.get()));
  return (
    <View
      collapsable={false}
      accessibilityRole="list"
      accessibilityLabel="Heures du jour"
      style={[styles.grid, { width }]}
    >
      {OFFICE_HOURS.map((hour) => (
        <HourButton
          key={hour}
          address={{ date: shown.date, hour, book: shown.book }}
          // Un cheveu de moins : la somme des arrondis ferait passer la dernière case à la ligne.
          width={Math.floor(cellWidth * 10) / 10}
          isShown={hour === shown.hour}
          isNow={shown.date === today && hour === hourOfMoment}
        />
      ))}
    </View>
  );
}

/** Corps de la maquette. */
const NAME_SIZE = 13.5;
const NOW_SIZE = 10.5;

type HourButtonProps = {
  readonly address: HourAddress;
  readonly width: number;
  readonly isShown: boolean;
  /** Vrai : l'heure du moment, d'après le téléphone. */
  readonly isNow: boolean;
};

const describeHour = (hour: OfficeHour, isNow: boolean): string =>
  isNow ? `${nameHour(hour)}, ${NOW_WORD}` : nameHour(hour);

function HourButton({ address, width, isShown, isNow }: HourButtonProps) {
  const { colors, shape } = useAppTheme();
  const { choose } = useHourChoice();
  const { hour } = address;
  const ink = { color: isShown ? colors.background : colors.ink };
  return (
    <Touchable
      accessibilityLabel={describeHour(hour, isNow)}
      accessibilityState={{ selected: isShown }}
      onPress={() => choose(address)}
      style={[styles.hour, { width, backgroundColor: isShown ? colors.ink : colors.block }]}
    >
      <AppText
        type={HOUR_NAME_TYPE}
        family={isShown ? FONT.touchStrong : FONT.touch}
        style={[styles.centered, { fontSize: NAME_SIZE * shape.fontScale }, ink]}
      >
        {nameHour(hour)}
      </AppText>
      {isNow && (
        <AppText type={NOW_TYPE} style={[styles.centered, { fontSize: NOW_SIZE * shape.fontScale }, ink]}>
          {NOW_WORD}
        </AppText>
      )}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  hour: { minHeight: TARGET.large, paddingVertical: SPACE[2], borderRadius: RADIUS.medium },
  centered: { textAlign: 'center' },
});
