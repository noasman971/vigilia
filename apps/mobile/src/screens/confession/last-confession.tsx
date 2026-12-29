import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useToday } from '../../liturgy/use-today';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Icon } from '../../ui/icon';
import { formatLongDate } from '../../ui/liturgical-words';
import { PageText } from '../../ui/page';
import { PillButton, RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { addMonths, formatMonth, listMonthWeeks, readMonthOf } from '../calendar/calendar-months';
import { DAY_LETTERS } from '../me/candle-days';
import { describeSince } from './fault-words';

/** « Ma dernière confession, il y a 12 jours », et sa date, qui se change dans une feuille. */
export function LastConfession() {
  const { colors } = useAppTheme();
  const { lastConfession } = useDiary();
  const today = useToday();
  const [isOpen, setOpen] = useState(false);
  const since = lastConfession === '' ? '' : `, ${describeSince(lastConfession, today)}`;
  const choose = (date: string) => {
    changeDiary((diary) => ({ ...diary, lastConfession: date }));
    setOpen(false);
  };
  return (
    <View style={styles.block}>
      <PageText isSoft>{`Ma dernière confession${since}`}</PageText>
      <Touchable
        accessibilityLabel={`Ma dernière confession : ${lastConfession === '' ? 'choisir une date' : formatLongDate(lastConfession)}`}
        onPress={() => setOpen(true)}
        style={[styles.field, { backgroundColor: colors.block, borderColor: colors.hairline }]}
      >
        <AppText
          type="ui"
          family={FONT.text}
          tone={lastConfession === '' ? 'inkSoft' : 'ink'}
          style={styles.date}
        >
          {lastConfession === '' ? 'Choisir une date' : formatLongDate(lastConfession)}
        </AppText>
        <Icon name="calendar" size={20} />
      </Touchable>
      <BottomSheet
        visible={isOpen}
        title="Ma dernière confession"
        variant="tall"
        onClose={() => setOpen(false)}
      >
        <DateChoice today={today} chosen={lastConfession} onChoose={choose} />
      </BottomSheet>
    </View>
  );
}

type DateChoiceProps = {
  readonly today: string;
  /** Vide : aucune date. */
  readonly chosen: string;
  readonly onChoose: (date: string) => void;
};

/** Un mois à la fois, jusqu'à aujourd'hui. */
function DateChoice({ today, chosen, onChoose }: DateChoiceProps) {
  const [month, setMonth] = useState(readMonthOf(chosen === '' ? today : chosen));
  const previous = addMonths(month, -1);
  const next = month < readMonthOf(today) ? addMonths(month, 1) : null;
  return (
    <View style={styles.month}>
      <View style={styles.head}>
        <RoundButton
          icon="left"
          label="Mois précédent"
          onPress={() => previous !== null && setMonth(previous)}
        />
        <AppText type="ui" family={FONT.titleSemiBold} heading style={styles.name}>
          {formatMonth(month)}
        </AppText>
        {next === null ? (
          <View style={styles.gap} />
        ) : (
          <RoundButton icon="right" label="Mois suivant" onPress={() => setMonth(next)} />
        )}
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.week}>
        {DAY_LETTERS.map((letter, rank) => (
          <AppText key={rank} type="tab" tone="inkSoft" style={styles.letter}>
            {letter}
          </AppText>
        ))}
      </View>
      {listMonthWeeks(month).map((week, index) => (
        <View key={index} style={styles.week}>
          {week.map((day, rank) =>
            day === null || day > today ? (
              <View key={rank} style={styles.cell} />
            ) : (
              <Day key={rank} day={day} isChosen={day === chosen} onPress={() => onChoose(day)} />
            ),
          )}
        </View>
      ))}
      {chosen !== '' && (
        <PillButton label="Effacer la date" onPress={() => onChoose('')} style={styles.clear} />
      )}
    </View>
  );
}

type DayProps = { readonly day: string; readonly isChosen: boolean; readonly onPress: () => void };

function Day({ day, isChosen, onPress }: DayProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={formatLongDate(day)}
      accessibilityState={{ selected: isChosen }}
      onPress={onPress}
      style={[styles.cell, isChosen && { backgroundColor: colors.ink }]}
    >
      <AppText
        type="label"
        family={FONT.touch}
        style={[styles.name, isChosen && { color: colors.background }]}
      >
        {String(Number(day.slice(8)))}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  block: { gap: SPACE[1], paddingTop: SPACE[5] },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: SPACE[4],
    paddingHorizontal: SPACE[4],
    minHeight: 54,
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.large,
  },
  date: { flexShrink: 1 },
  month: { gap: SPACE[1], paddingBottom: SPACE[4] },
  head: { flexDirection: 'row', alignItems: 'center' },
  name: { flexGrow: 1, textAlign: 'center' },
  /** Place du bouton absent : le nom du mois reste au milieu. */
  gap: { width: TARGET.normal },
  week: { flexDirection: 'row' },
  letter: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, minWidth: 0, minHeight: TARGET.normal, borderRadius: RADIUS.medium },
  clear: { alignSelf: 'center', marginTop: SPACE[2] },
});
