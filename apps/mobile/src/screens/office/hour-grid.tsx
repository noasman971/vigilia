import { OFFICE_HOURS, type OfficeHour } from '@vigilia/liturgy-engine';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { usePhoneHour, useToday } from '../../liturgy/use-today';
import { useReadingColumn } from '../../reading/use-reading-column';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';
import { useHourChoice } from './hour-choice';
import type { HourAddress } from './hour-place';
import { countHourColumns, HOUR_NAME_TYPE, NOW_OVERHANG, NOW_WORD } from './hour-sizes';
import { AVAILABLE_HOURS, isAvailableHour, isHourNow, nameHour } from './hours';

const COLUMN_WIDTHS = { 4: '25%', 2: '50%', 1: '100%' } as const;

/** Les huit heures du jour. Une heure que l'app n'ouvre pas encore se montre, et se dit. */
export function HourGrid({ shown }: { readonly shown: HourAddress }) {
  const { shape } = useAppTheme();
  const { columnWidth } = useReadingColumn();
  const today = useToday();
  const phoneHour = usePhoneHour();
  const width = COLUMN_WIDTHS[countHourColumns(shape, columnWidth, PixelRatio.get())];
  return (
    <View>
      <View
        collapsable={false}
        accessibilityRole="list"
        accessibilityLabel="Heures du jour"
        style={styles.grid}
      >
        {OFFICE_HOURS.map((hour) => (
          <HourButton
            key={hour}
            address={{ date: shown.date, hour }}
            width={width}
            isShown={hour === shown.hour}
            isNow={shown.date === today && isHourNow(hour, phoneHour)}
          />
        ))}
      </View>
      {AVAILABLE_HOURS.length < OFFICE_HOURS.length && (
        <AppText type="small" family={FONT.textItalic} tone="inkSoft" style={styles.note}>
          Les autres heures ne sont pas encore disponibles.
        </AppText>
      )}
    </View>
  );
}

type HourButtonProps = {
  readonly address: HourAddress;
  readonly width: `${number}%`;
  readonly isShown: boolean;
  /** Vrai : l'heure du moment, d'après le téléphone. */
  readonly isNow: boolean;
};

const describeHour = (hour: OfficeHour, isNow: boolean): string => {
  const words = [
    nameHour(hour),
    isNow ? NOW_WORD : null,
    isAvailableHour(hour) ? null : 'pas encore disponible',
  ];
  return words.filter((word) => word !== null).join(', ');
};

function HourButton({ address, width, isShown, isNow }: HourButtonProps) {
  const { choose } = useHourChoice();
  const { hour } = address;
  return (
    <Touchable
      accessibilityLabel={describeHour(hour, isNow)}
      accessibilityState={{ selected: isShown }}
      onPress={() => choose(address)}
      style={[styles.hour, { width }]}
    >
      <AppText
        type={HOUR_NAME_TYPE}
        family={isShown ? FONT.textSemiBold : FONT.text}
        tone={isAvailableHour(hour) ? 'ink' : 'inkSoft'}
        style={styles.centered}
      >
        {nameHour(hour)}
      </AppText>
      {isNow && (
        <AppText type={HOUR_NAME_TYPE} family={FONT.textItalic} tone="inkSoft" style={styles.now}>
          {NOW_WORD}
        </AppText>
      )}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: SPACE[2] },
  hour: { alignItems: 'center', paddingVertical: SPACE[1] },
  centered: { textAlign: 'center' },
  now: { textAlign: 'center', marginHorizontal: -NOW_OVERHANG },
  note: { textAlign: 'center' },
});
