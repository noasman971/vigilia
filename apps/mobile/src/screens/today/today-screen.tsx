import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useContentState, type ContentState } from '../../content/content-context';
import { useEngine } from '../../liturgy/engine-context';
import { useToday } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { PAGE_MARGIN, PageText, PageTitle, ScrollPage } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Screen } from '../../ui/screen';
import { PreviousVersionNotice } from '../installation/previous-version-notice';
import { CalendarCard } from './calendar-card';
import { DayHero } from './day-hero';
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
  const today = readToday(engine, state.content.data, date);
  // Un nouveau jour repart du haut de la page.
  return today === null ? <TodayFailure key={date} /> : <DayPage key={date} today={today} />;
}

function DayPage({ today }: { readonly today: TodayContent }) {
  const { date } = today.day;
  return (
    <ScrollPage bottom="tabs" isFullBleed>
      <DayHero today={today} />
      <Notice />
      <QuickTiles date={date} />
      <CalendarCard today={date} />
      <TodaySection today={today} />
      <MomentSection date={date} />
      {today.tomorrow !== null && <TomorrowSection day={today.tomorrow} />}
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
