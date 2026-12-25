import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { nameCelebrationOf } from '../../liturgy/celebration-name';
import { UNVERIFIED_YEAR_TEXT, type DayView } from '../../liturgy/day-view';
import { PERIOD_WORDS } from '../../liturgy/season-words';
import { useToday } from '../../liturgy/use-today';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Button, LinkButton } from '../../ui/button';
import { ColorDot } from '../../ui/color-dot';
import { capitalize, formatLongDate } from '../../ui/liturgical-words';
import { NOVENA_TEXTS } from '../prayers/novena-words';
import type { CalendarDay } from './calendar-days';
import { DayTitle } from './day-title';
import {
  describeColorAndClass,
  describeMassColors,
  describeMassCount,
  describeUntitledMemories,
  FAILED_DAY_TEXT,
} from './day-words';

type DayDetailProps = {
  readonly day: CalendarDay;
  /** Vrai : le titre latin est ici ; faux, la feuille le porte déjà. */
  readonly hasTitle: boolean;
  /** Avant d'ouvrir la messe : la feuille se ferme. */
  readonly onLeave?: () => void;
};

/** Un jour en entier : date, temps liturgique, titre, couleur, classe, mémoires, et la porte de sa messe. */
export function DayDetail({ day, hasTitle, onLeave }: DayDetailProps) {
  const { date, view } = day;
  return (
    <>
      <AppText type="ui" numerals="oldstyle">
        {formatLongDate(date)}
      </AppText>
      {view !== null && (
        <AppText type="small" tone="inkSoft">
          {PERIOD_WORDS[view.period].name}
        </AppText>
      )}
      {view === null && hasTitle && <AppText type="ui">{FAILED_DAY_TEXT}</AppText>}
      {view !== null && <DayFacts day={view} hasTitle={hasTitle} onLeave={onLeave} />}
    </>
  );
}

type DayFactsProps = Pick<DayDetailProps, 'hasTitle' | 'onLeave'> & { readonly day: DayView };

function DayFacts({ day, hasTitle, onLeave }: DayFactsProps) {
  const router = useRouter();
  const today = useToday();
  const massCount = describeMassCount(day);
  const notes = [
    describeMassColors(day),
    massCount === null ? null : `${capitalize(massCount)} ce jour-là.`,
    describeUntitledMemories(day),
    day.isVerifiedYear ? null : UNVERIFIED_YEAR_TEXT,
  ].filter((note) => note !== null);
  const openNovena = () => {
    onLeave?.();
    router.navigate({ pathname: '/neuvaine/[id]', params: { id: 'nouvelle', fete: day.date } });
  };
  const openMass = () => {
    onLeave?.();
    // Revient aux onglets, sur la messe : les empiler une seconde fois garderait deux pages de lecture.
    router.dismissTo({ pathname: '/messe', params: { date: day.date } });
  };
  return (
    <>
      {hasTitle && <DayTitle title={day.title} type="block" heading />}
      <ColorLine day={day} />
      {day.commemorationTitles.map((title) => (
        <Memory key={title} title={title} />
      ))}
      {notes.map((note) => (
        <AppText key={note} type="ui">
          {note}
        </AppText>
      ))}
      <Button label={`${nameCelebrationOf(day)} de ce jour`} onPress={openMass} style={styles.button} />
      {day.date > today && <LinkButton label={NOVENA_TEXTS.beforeThisDay} onPress={openNovena} />}
    </>
  );
}

/** Pastille, « Violet · 2e classe ». */
function ColorLine({ day }: { readonly day: DayView }) {
  const { written, spoken } = describeColorAndClass(day);
  if (written === '') return null;
  return (
    <View style={styles.colorLine}>
      {day.color !== null && <ColorDot color={day.color.color} allowed={day.color.allowedColor} />}
      <AppText type="ui" numerals="lining" accessibilityLabel={spoken} style={styles.words}>
        {written}
      </AppText>
    </View>
  );
}

/** Deux textes : le lecteur d'écran d'iOS change de voix entre le français et le latin. */
function Memory({ title }: { readonly title: string }) {
  const { shape } = useAppTheme();
  return (
    <View style={shape.isNarrow ? undefined : styles.memory}>
      <AppText type="ui">Mémoire :</AppText>
      <AppText type="ui" language="la" style={styles.words}>
        {title}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  colorLine: { flexDirection: 'row', alignItems: 'center', columnGap: SPACE[2], marginVertical: SPACE[1] },
  memory: { flexDirection: 'row', columnGap: SPACE[1] },
  words: { flexGrow: 1, flexShrink: 1 },
  button: { marginTop: SPACE[4] },
});
