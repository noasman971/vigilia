import { StyleSheet, View } from 'react-native';
import type { DayView } from '../../liturgy/day-view';
import { SPACE } from '../../theme/tokens';
import { ColorDot } from '../../ui/color-dot';
import { formatLongDate } from '../../ui/liturgical-words';
import { PAGE_MARGIN, PageText, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Row, RowDate, RowGroup } from '../../ui/rows';
import { formatMonth, readMonthOf } from '../calendar/calendar-months';
import { describeColorAndClass, MISSING_TITLE_TEXT } from '../calendar/day-words';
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
      <PageText>{NOVENA_TEXTS.chooseFeast}</PageText>
      <PillButton label={NOVENA_TEXTS.withoutFeast} onPress={() => onChoose(null)} style={styles.button} />
      {months.map(({ month, days }) => {
        const feasts = listComingFeasts(days, today);
        if (feasts.length === 0) return null;
        return (
          <View key={month}>
            <SectionTitle>{formatMonth(month)}</SectionTitle>
            <RowGroup>
              {feasts.map((day) => (
                <FeastRow key={day.date} day={day} onPress={() => onChoose(day.date)} />
              ))}
            </RowGroup>
          </View>
        );
      })}
      {isReady ? (
        hasNext && <PillButton label={NOVENA_TEXTS.moreFeasts} onPress={loadNext} style={styles.button} />
      ) : (
        <View style={styles.loading}>
          <PageText isSoft>{NOVENA_TEXTS.loading}</PageText>
        </View>
      )}
    </>
  );
}

function FeastRow({ day, onPress }: { readonly day: DayView; readonly onPress: () => void }) {
  const { written, spoken } = describeColorAndClass(day);
  const title = day.title === '' ? MISSING_TITLE_TEXT : day.title;
  return (
    <Row
      accessibilityLabel={`${title}, ${formatLongDate(day.date, false)}, ${spoken}`}
      title={title}
      titleLanguage={day.title === '' ? 'fr' : 'la'}
      text={written}
      before={
        <RowDate day={Number(day.date.slice(8))}>
          {day.color !== null && <ColorDot color={day.color.color} allowed={day.color.allowedColor} />}
        </RowDate>
      }
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'flex-start', marginHorizontal: PAGE_MARGIN, marginTop: SPACE[4] },
  loading: { paddingTop: SPACE[4] },
});
