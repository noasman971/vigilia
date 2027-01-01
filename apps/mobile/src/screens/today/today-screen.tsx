import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useContentState, type ContentState } from '../../content/content-context';
import { useEngine } from '../../liturgy/engine-context';
import { chooseDay, useChosenDay } from '../../liturgy/chosen-day';
import { useToday } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { PAGE_MARGIN, PageText, PageTitle, ScrollPage } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Screen } from '../../ui/screen';
import { PreviousVersionNotice } from '../installation/previous-version-notice';
import { useMassAhead } from '../mass/use-mass-ahead';
import { CalendarCard } from './calendar-card';
import { useCalendarRequest } from './use-calendar-request';
import { DayChange } from './day-change';
import { DayHero } from './day-hero';
import { DayQuote } from './day-quote';
import { DayVerse } from './day-verse';
import { MomentSection, TodaySection, TomorrowSection } from './day-sections';
import { QuickTiles } from './quick-tiles';
import { readToday, type TodayContent } from './today-content';

/** Accueil : le jour, l'heure, et tout ce qu'on peut prier maintenant. */
export function TodayScreen() {
  const { state } = useContentState();
  // Le temps de l'installation, l'app montre son écran d'installation ; ici, seulement le fond.
  return state.status === 'ready' ? <TodayPage state={state} /> : <Screen />;
}

function TodayPage({ state }: { readonly state: Extract<ContentState, { status: 'ready' }> }) {
  const engine = useEngine();
  const date = useToday();
  const chosen = useChosenDay();
  const day = readToday(engine, state.content.data, chosen);
  useMassAhead({ content: state.content, today: date, chosen });
  // Un nouveau jour repart du haut de la page ; un jour choisi dans le calendrier la laisse où elle est.
  return day === null ? <TodayFailure key={date} /> : <DayPage key={date} today={date} day={day} />;
}

type DayPageProps = {
  readonly today: string;
  /** Le jour choisi : aujourd'hui, le plus souvent. */
  readonly day: TodayContent;
};

function DayPage({ today, day }: DayPageProps) {
  const { date } = day.day;
  const isToday = date === today;
  const { scrollRef, calendarRef } = useCalendarRequest();
  return (
    <ScrollPage bottom="tabs" isFullBleed scrollRef={scrollRef}>
      <DayChange date={date}>
        <DayHero today={day} />
      </DayChange>
      <Notice />
      <QuickTiles date={date} />
      <View ref={calendarRef} collapsable={false}>
        <CalendarCard today={today} chosenDate={date} onChoose={(next) => chooseDay(next, today)} />
      </View>
      <DayChange date={date}>
        <DayVerse today={day} />
        <TodaySection today={day} isToday={isToday} />
        <DayQuote date={date} />
        <MomentSection date={date} />
        {day.tomorrow !== null && <TomorrowSection day={day.tomorrow} isTomorrow={isToday} />}
      </DayChange>
    </ScrollPage>
  );
}

/** Encart : les nouveaux textes n'ont pas pu être installés. */
function Notice() {
  const { state } = useContentState();
  if (state.status !== 'ready' || !state.keptPreviousVersion) return null;
  return (
    <View style={styles.notice}>
      <PreviousVersionNotice />
    </View>
  );
}

/** Le calcul du jour a échoué : le reste de l'app reste à portée. */
function TodayFailure() {
  const router = useRouter();
  return (
    <ScrollPage bottom="tabs">
      <Notice />
      <PageTitle>Aujourd’hui</PageTitle>
      <PageText>Nous n’avons pas pu préparer ce jour.</PageText>
      <PillButton
        label="Ouvrir le calendrier"
        isMain
        onPress={() => router.navigate('/calendrier')}
        style={styles.calendar}
      />
    </ScrollPage>
  );
}

const styles = StyleSheet.create({
  notice: { paddingTop: SPACE[4] },
  calendar: { alignSelf: 'flex-start', marginHorizontal: PAGE_MARGIN, marginTop: SPACE[5] },
});
