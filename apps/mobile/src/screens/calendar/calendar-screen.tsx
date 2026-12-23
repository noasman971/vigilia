import { useReducer, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { announce } from '../../accessibility/announce';
import { useToday } from '../../liturgy/use-today';
import { BackRim } from '../../navigation/back-rim';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { Screen } from '../../ui/screen';
import { Segments, type Choice } from '../../ui/segments';
import type { CalendarDay } from './calendar-days';
import { formatMonth, readMonthOf, readYearOf } from './calendar-months';
import { openCalendar, reduceCalendar, type CalendarView } from './calendar-state';
import { DaySheet } from './day-sheet';
import { MonthView } from './month-view';
import { UpcomingList } from './upcoming-list';
import { YearView } from './year-view';

const VIEWS: readonly Choice<CalendarView>[] = [
  { value: 'upcoming', label: 'À venir' },
  { value: 'month', label: 'Mois' },
  { value: 'year', label: 'Année' },
];

const NARROW_MONTH_TEXT = 'Avec un très grand texte, le mois se lit en liste.';

/** Écran Calendrier : voir venir les fêtes, choisir un jour, ouvrir sa messe. */
export function CalendarScreen() {
  const today = useToday();
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  const { top } = useSafeAreaInsets();
  const [state, dispatch] = useReducer(reduceCalendar, today, openCalendar);
  const [seenMonth, setSeenMonth] = useState(state.month);
  const [sheet, setSheet] = useState<{ readonly day: CalendarDay; readonly isOpen: boolean } | null>(null);

  const { view, month, chosenDate } = state;
  const besideBack = settings.hand === 'left' ? styles.atLeftEdge : styles.atRightEdge;
  // Sept colonnes ne tiennent plus : le mois se lit en liste, comme « À venir ».
  const isList = view === 'upcoming' || (view === 'month' && shape.isVeryNarrow);
  // La grille et l'année restent en place : le lecteur d'écran ne verrait pas qu'elles ont changé. Une grille
  // ouverte depuis l'année remplace le bouton touché. La liste, elle, prend le lecteur d'écran là où elle mène.
  const announceMove = (target: string, shown = view) => {
    if (shown === 'month' && !shape.isVeryNarrow) announce(formatMonth(target));
    if (shown === 'year') announce(String(readYearOf(target)));
  };
  const commands = {
    onGoToToday: () => {
      dispatch({ type: 'go-to-today', today });
      announceMove(readMonthOf(today));
    },
    onGoToMonth: (target: string) => {
      dispatch({ type: 'go-to-month', month: target, today });
      announceMove(target);
    },
  };
  const showView = (next: CalendarView) =>
    dispatch({ type: 'show-view', view: next, month: isList ? seenMonth : month, today });

  return (
    <Screen>
      <View style={[styles.page, { paddingTop: top }]}>
        {isList && (
          <UpcomingList
            key={`${view} ${month} ${state.moveCount}`}
            start={month}
            today={today}
            isOnToday={state.isOnToday}
            takesFocus={state.hasMoved}
            notice={view === 'month' ? NARROW_MONTH_TEXT : null}
            onSelectDay={(day) => setSheet({ day, isOpen: true })}
            onSeeMonth={setSeenMonth}
            {...commands}
          />
        )}
        {view === 'month' && !isList && (
          <MonthView
            month={month}
            today={today}
            chosenDate={chosenDate}
            onChooseDay={(date) => dispatch({ type: 'choose-day', date })}
            {...commands}
          />
        )}
        {view === 'year' && (
          <YearView
            month={month}
            today={today}
            onOpenMonth={(target) => {
              dispatch({ type: 'open-month', month: target, today });
              announceMove(target, 'month');
            }}
            {...commands}
          />
        )}
      </View>
      <BackRim>
        <View style={[styles.views, shape.isVeryNarrow ? styles.fullWidth : besideBack]}>
          <Segments label="Vue du calendrier" value={view} choices={VIEWS} onChange={showView} />
        </View>
      </BackRim>
      {sheet !== null && (
        <DaySheet
          day={sheet.day}
          visible={sheet.isOpen}
          onClose={() => setSheet({ day: sheet.day, isOpen: false })}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  views: { flexGrow: 1, marginVertical: SPACE[2] },
  atRightEdge: { marginRight: SPACE[3] },
  atLeftEdge: { marginLeft: SPACE[3] },
  fullWidth: { flexBasis: '100%', paddingHorizontal: SPACE[3], paddingBottom: SPACE[2], marginVertical: 0 },
});
