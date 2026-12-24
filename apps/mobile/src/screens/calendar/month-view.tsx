import { ScrollView, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Block } from '../../ui/block';
import { DayDetail } from './day-detail';
import { MonthGrid } from './month-grid';
import { MonthHeader } from './month-header';
import { useCalendarDay } from './use-calendar-days';

type MonthViewProps = {
  readonly month: string;
  readonly today: string;
  readonly chosenDate: string;
  readonly onChooseDay: (date: string) => void;
  readonly onGoToMonth: (month: string) => void;
  readonly onGoToToday: () => void;
};

/** « Mois » : la grille, sa légende, et le jour choisi en entier. */
export function MonthView(props: MonthViewProps) {
  const { month, today, chosenDate, onChooseDay, onGoToMonth, onGoToToday } = props;
  const { margins } = useAppTheme();
  const chosenDay = useCalendarDay(chosenDate);
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <MonthHeader month={month} onGoToMonth={onGoToMonth} onGoToToday={onGoToToday} />
      <MonthGrid key={month} month={month} today={today} chosenDate={chosenDate} onChooseDay={onChooseDay} />
      <View style={[styles.legend, { paddingHorizontal: margins.margin }]}>
        <AppText
          type="small"
          tone="inkSoft"
          accessibilityLabel="Encadré : première classe. Gras : deuxième classe. Souligné : aujourd’hui. Trait en haut : jour choisi."
        >
          Encadré : 1ʳᵉ classe. Gras : 2ᵉ classe. Souligné : aujourd’hui. Trait en haut : jour choisi.
        </AppText>
      </View>
      <Block tone="blockLit" accessibilityLabel="Jour choisi">
        <DayDetail day={chosenDay} hasTitle />
      </Block>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: SPACE[6] },
  legend: { paddingTop: SPACE[2], paddingBottom: SPACE[5] },
});
