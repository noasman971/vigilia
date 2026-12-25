import { StyleSheet, View } from 'react-native';
import type { DayView } from '../../liturgy/day-view';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Button } from '../../ui/button';
import { formatLongDate } from '../../ui/liturgical-words';
import { Touchable } from '../../ui/touchable';
import { formatMonth, readMonthOf } from '../calendar/calendar-months';
import { DayTitle } from '../calendar/day-title';
import { describeColorAndClass } from '../calendar/day-words';
import { useCalendarMonths } from '../calendar/use-calendar-days';
import { listComingFeasts } from './novena-feasts';
import { NOVENA_TEXTS } from './novena-words';

/** Mois calculés à l'ouverture. Les suivants se demandent. */
const FIRST_MONTHS = 2;

type FeastListProps = {
  readonly today: string;
  /** `null` : une neuvaine sans fête. */
  readonly onChoose: (date: string | null) => void;
};

/** Fêtes à venir, calculées par le moteur, mois par mois. */
export function FeastList({ today, onChoose }: FeastListProps) {
  const { months, isReady, hasNext, loadNext } = useCalendarMonths(readMonthOf(today), FIRST_MONTHS);
  return (
    <>
      <AppText type="ui">{NOVENA_TEXTS.chooseFeast}</AppText>
      <Button label={NOVENA_TEXTS.withoutFeast} onPress={() => onChoose(null)} style={styles.start} />
      {months.map(({ month, days }) => {
        const feasts = listComingFeasts(days, today);
        if (feasts.length === 0) return null;
        return (
          <View key={month}>
            <AppText type="block" heading>
              {formatMonth(month)}
            </AppText>
            {feasts.map((day) => (
              <FeastRow key={day.date} day={day} onPress={() => onChoose(day.date)} />
            ))}
          </View>
        );
      })}
      {isReady ? (
        hasNext && <Button label={NOVENA_TEXTS.moreFeasts} onPress={loadNext} style={styles.start} />
      ) : (
        <AppText type="small" tone="inkSoft">
          {NOVENA_TEXTS.loading}
        </AppText>
      )}
    </>
  );
}

function FeastRow({ day, onPress }: { readonly day: DayView; readonly onPress: () => void }) {
  const date = formatLongDate(day.date, false);
  const { written, spoken } = describeColorAndClass(day);
  return (
    <Touchable accessibilityLabel={`${day.title}, ${date}, ${spoken}`} onPress={onPress} style={styles.row}>
      <DayTitle title={day.title} type="ui" />
      <AppText type="small" tone="inkSoft" numerals="lining">
        {`${date} · ${written}`}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  start: { alignSelf: 'flex-start' },
  row: { paddingVertical: SPACE[2] },
});
