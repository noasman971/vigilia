import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { nameDay } from '../../companion/texts';
import { useDayWords } from '../../companion/use-texts';
import { findFeastGravure } from '../../gravures/choose-gravure';
import { Engraving } from '../../gravures/engraving';
import { nameCelebrationOf, type CelebrationName } from '../../liturgy/celebration-name';
import type { DayView } from '../../liturgy/day-view';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useDayGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { MemoryLines } from '../../ui/day-lines';
import { capitalize, formatLongDate } from '../../ui/liturgical-words';
import { PillButton } from '../../ui/pills';
import { YearNotice } from '../../ui/year-notice';
import { describeMassCount, FAILED_DAY_TEXT, MISSING_TITLE_TEXT } from '../calendar/day-words';
import { DayLines } from './day-lines';

const MASS_LINKS: Readonly<Record<CelebrationName, string>> = {
  Messe: 'Lire la messe',
  'Action liturgique': 'Lire l’action liturgique',
  'Vigile pascale': 'Lire la vigile pascale',
};

type ChosenDayProps = {
  readonly date: string;
  /** `null` : le jour ne se calcule pas. */
  readonly day: DayView | null;
};

/** Le jour choisi dans la carte : sa fête, et sa messe à une touche. */
export function ChosenDay({ date, day }: ChosenDayProps) {
  const { shape } = useAppTheme();
  const router = useRouter();
  const frenchTitle = nameDay(useDayWords(), date);
  const ground = useDayGround(day?.color?.color ?? null);
  const gravure = day === null ? null : findFeastGravure(day.title);
  return (
    <>
      <View style={styles.day}>
        {gravure !== null && !shape.isNarrow && (
          // La grande gravure de saint Étienne a trop de monde pour un si petit cadre.
          <Engraving
            name={gravure === 'etienne' ? 'vignette' : gravure}
            ink={ground.ink}
            style={styles.picture}
          />
        )}
        <View style={styles.words}>
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {frenchTitle === null ? formatLongDate(date) : formatLongDate(date).replace(/ \d{4}$/, '')}
          </AppText>
          {day === null ? (
            <AppText type="ui">{FAILED_DAY_TEXT}</AppText>
          ) : (
            <DayFacts day={day} frenchTitle={frenchTitle} />
          )}
        </View>
      </View>
      <PillButton
        label={MASS_LINKS[nameCelebrationOf(day)]}
        onPress={() => router.navigate({ pathname: '/messe', params: { date } })}
        style={styles.mass}
      />
    </>
  );
}

function DayFacts({ day, frenchTitle }: { readonly day: DayView; readonly frenchTitle: string | null }) {
  const massCount = describeMassCount(day);
  return (
    <>
      <AppText type="ui" family={FONT.touchStrong} heading language={day.title === '' ? 'fr' : 'la'}>
        {day.title === '' ? MISSING_TITLE_TEXT : day.title}
      </AppText>
      {frenchTitle !== null && (
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {frenchTitle}
        </AppText>
      )}
      <DayLines day={day} />
      {massCount !== null && (
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {capitalize(massCount)}
        </AppText>
      )}
      <MemoryLines
        titles={day.commemorationTitles}
        untitledCount={day.untitledCommemorationCount}
        type="small"
        tone="inkSoft"
      />
      <YearNotice isVerified={day.isVerifiedYear} />
    </>
  );
}

const styles = StyleSheet.create({
  day: { flexDirection: 'row', alignItems: 'center', gap: SPACE[4] },
  picture: { width: 96, height: 112, borderRadius: RADIUS.medium },
  words: { flex: 1, gap: 2 },
  mass: { marginTop: SPACE[4] },
});
