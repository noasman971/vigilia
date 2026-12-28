import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PERIOD_WORDS } from '../../liturgy/season-words';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon, type IconName } from '../../ui/icon';
import { capitalize, WEEKDAY_NAMES } from '../../ui/liturgical-words';
import { PAGE_MARGIN } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { formatMonth, readMonthOf } from '../calendar/calendar-months';
import { useCalendarDay } from '../calendar/use-calendar-days';
import { CardDayButton } from './card-day';
import { listCardWeeks, moveCard, type CardState } from './card-dates';
import { ChosenDay } from './chosen-day';
import { useCardDays } from './use-card-days';

const PADDING = SPACE[4];
const DAYS_IN_WEEK = 7;
/** Noms des flèches, pour le lecteur d'écran. */
const ARROWS = {
  week: { previous: 'Semaine précédente', next: 'Semaine suivante' },
  month: { previous: 'Mois précédent', next: 'Mois suivant' },
} as const;

/** Calendrier de l'accueil : la semaine ou le mois, à la couleur de chaque jour, et le jour choisi. */
type CalendarCardProps = {
  readonly today: string;
  readonly chosenDate: string;
  readonly onChoose: (date: string) => void;
};

export function CalendarCard({ today, chosenDate, onChoose: choose }: CalendarCardProps) {
  const { colors } = useAppTheme();
  const [shown, setShown] = useState<CardState['view']>('week');
  const state: CardState = { view: shown, chosenDate };
  const { view } = useCalendarDay(state.chosenDate);
  const move = (step: 1 | -1) => choose(moveCard(state, step, today).chosenDate);
  const arrows = ARROWS[state.view];
  return (
    <View style={[styles.card, { backgroundColor: colors.block }]}>
      <View style={styles.head}>
        <RoundButton icon="left" label={arrows.previous} onPress={() => move(-1)} />
        <View style={styles.month}>
          <AppText type="block" heading style={styles.centered}>
            {formatMonth(readMonthOf(state.chosenDate))}
          </AppText>
          {view !== null && (
            <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
              {PERIOD_WORDS[view.period].name}
            </AppText>
          )}
        </View>
        <RoundButton icon="right" label={arrows.next} onPress={() => move(1)} />
      </View>
      <DayGrid state={state} today={today} onChoose={choose} />
      <ChosenDay date={state.chosenDate} day={view} />
      <CardFooter
        state={state}
        today={today}
        onToday={() => choose(today)}
        onToggle={() => setShown((current) => (current === 'week' ? 'month' : 'week'))}
      />
    </View>
  );
}

type DayGridProps = {
  readonly state: CardState;
  readonly today: string;
  readonly onChoose: (date: string) => void;
};

function DayGrid({ state, today, onChoose }: DayGridProps) {
  const { shape } = useAppTheme();
  const weeks = listCardWeeks(state);
  const days = useCardDays(weeks.flat());
  const cellWidth = (shape.width - 2 * (PAGE_MARGIN + PADDING)) / DAYS_IN_WEEK;
  const month = readMonthOf(state.chosenDate);
  return (
    <View style={styles.grid}>
      {/* Chaque case dit déjà son jour en entier. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.week}>
        {WEEKDAY_NAMES.map((name) => (
          <AppText key={name} type="tab" tone="inkSoft" style={styles.weekday}>
            {capitalize(name).charAt(0)}
          </AppText>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.week}>
          {week.map((date) => (
            <CardDayButton
              key={date}
              date={date}
              day={days.get(date)}
              cellWidth={cellWidth}
              isToday={date === today}
              isChosen={date === state.chosenDate}
              isOutside={state.view === 'month' && readMonthOf(date) !== month}
              onChoose={() => onChoose(date)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

type CardFooterProps = {
  readonly state: CardState;
  readonly today: string;
  readonly onToday: () => void;
  readonly onToggle: () => void;
};

function CardFooter({ state, today, onToday, onToggle }: CardFooterProps) {
  const router = useRouter();
  const isWeek = state.view === 'week';
  return (
    <View style={styles.footer}>
      <FooterButton
        label={isWeek ? 'Voir le mois' : 'Voir la semaine'}
        icon={isWeek ? 'down' : 'up'}
        onPress={onToggle}
      />
      {state.chosenDate !== today && <FooterButton label="Aujourd’hui" onPress={onToday} />}
      <FooterButton label="Grandes fêtes" onPress={() => router.navigate('/fetes')} />
    </View>
  );
}

type FooterButtonProps = {
  readonly label: string;
  readonly icon?: IconName;
  readonly onPress: () => void;
};

const FOOTER_ICON = 18;

function FooterButton({ label, icon, onPress }: FooterButtonProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable onPress={onPress} style={styles.footerButton}>
      <AppText type="tab" tone="inkSoft">
        {label}
      </AppText>
      {icon !== undefined && <Icon name={icon} size={FOOTER_ICON} color={colors.inkSoft} />}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: PAGE_MARGIN,
    paddingHorizontal: PADDING,
    paddingTop: SPACE[3],
    paddingBottom: SPACE[2],
    borderRadius: RADIUS.large,
  },
  head: { flexDirection: 'row', alignItems: 'center' },
  month: { flex: 1 },
  centered: { textAlign: 'center' },
  grid: { marginTop: SPACE[2], marginBottom: SPACE[4] },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: SPACE[1] },
  footerButton: { flexDirection: 'row', alignItems: 'center', gap: SPACE[1], minHeight: TARGET.minimum },
});
