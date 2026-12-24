import type { Ref } from 'react';
import { View, type HostInstance } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { CalendarHeader, type HeaderMove } from './calendar-header';
import { addMonths, formatMonth, formatMonthName, readYearOf } from './calendar-months';
import { useThreadSides } from './calendar-sides';

type MonthHeaderProps = {
  readonly month: string;
  /** Phrase sous le titre, ou `null`. */
  readonly notice?: string | null;
  readonly onGoToMonth: (month: string) => void;
  readonly onGoToToday: () => void;
  readonly titleRef?: Ref<HostInstance>;
};

/** En-tête d'un mois. Chaque flèche porte le nom du mois où elle mène. */
export function MonthHeader({ month, notice = null, onGoToMonth, onGoToToday, titleRef }: MonthHeaderProps) {
  const { margins } = useAppTheme();
  const sides = useThreadSides(margins.rail + margins.margin, margins.margin);
  const moveBy = (count: number): HeaderMove => {
    const target = addMonths(month, count);
    return target === null ? null : { name: formatMonth(target), onPress: () => onGoToMonth(target) };
  };
  return (
    <>
      <CalendarHeader
        monthName={formatMonthName(month)}
        year={readYearOf(month)}
        previous={moveBy(-1)}
        next={moveBy(1)}
        onGoToToday={onGoToToday}
        titleRef={titleRef}
      />
      {notice !== null && (
        <View style={[sides, { paddingBottom: SPACE[4] }]}>
          <AppText type="small" tone="inkSoft">
            {notice}
          </AppText>
        </View>
      )}
    </>
  );
}
