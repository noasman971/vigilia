import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { isDayLectioStarted, isNewLectio, LECTIO_DAYS, readDayLectio } from '../../companion/diary';
import { toGravure } from '../../companion/texts';
import { useDiary } from '../../companion/use-diary';
import { useToday } from '../../liturgy/use-today';
import { isPortrait } from '../../personal/personal-session';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { formatLongDate, formatShortWeekday } from '../../ui/liturgical-words';
import { NumberedSteps } from '../../ui/numbered-steps';
import { PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowDate, RowGroup } from '../../ui/rows';
import { LectioHero } from '../lectio/lectio-hero';
import {
  DAY_GOSPEL,
  DAY_STEPS,
  PRESENTATION,
  SOURCES,
  writeNoMeditation,
  writePill,
} from './day-lectio-words';
import type { LectioOfDay } from './lectio-of-day';
import { useLectioWeek } from './use-day-lectio';

const HERO = { ratio: 1.35, focus: [50, 35] } as const;

/** Mène à la prière d'un jour ; sans méditation, à son évangile. */
function useOpenDay() {
  const router = useRouter();
  return ({ date, meditation }: LectioOfDay) =>
    router.navigate({ pathname: meditation === null ? '/evangile' : '/lectio/jour', params: { date } });
}

/** « Lectio divina » : la méditation du jour, les cinq temps, la semaine, et le plan pour toute la Bible. */
export function DayLectioScreen() {
  const today = useToday();
  const week = useLectioWeek(today);
  const [isAbout, setAbout] = useState(false);
  const lectio = week.find(({ date }) => date === today);
  return (
    <>
      <ScrollPage bottom="alone" isFullBleed>
        {lectio !== undefined && <Hero lectio={lectio} />}
        <View style={styles.presentation}>
          <PageText>{PRESENTATION}</PageText>
        </View>
        <SectionTitle>Les cinq temps</SectionTitle>
        <NumberedSteps steps={DAY_STEPS} />
        <SectionTitle>Cette semaine</SectionTitle>
        <RowGroup>
          {week.map((day) => (
            <DayRow key={day.date} lectio={day} isToday={day.date === today} />
          ))}
        </RowGroup>
        <Further onAbout={() => setAbout(true)} />
      </ScrollPage>
      <BottomSheet visible={isAbout} title="Ces méditations" variant="tall" onClose={() => setAbout(false)}>
        <View style={styles.about}>
          {SOURCES.map((text) => (
            <AppText key={text} type="ui" family={FONT.text}>
              {text}
            </AppText>
          ))}
        </View>
      </BottomSheet>
    </>
  );
}

function Hero({ lectio }: { readonly lectio: LectioOfDay }) {
  const { date, meditation, reference } = lectio;
  const day = readDayLectio(useDiary(), date);
  const open = useOpenDay();
  const shared = { ...HERO, pill: writePill(date), onPress: () => open(lectio) };
  if (meditation === null) {
    return (
      <LectioHero
        {...shared}
        gravure="cahier"
        title={DAY_GOSPEL}
        text={writeNoMeditation(reference)}
        button="Lire l’évangile"
      />
    );
  }
  const isStarted = isDayLectioStarted(day);
  return (
    <LectioHero
      {...shared}
      gravure={toGravure(meditation.gravure, isPortrait)}
      title={meditation.title}
      text={reference ?? ''}
      button={isStarted ? 'Reprendre' : day.isPrayed ? 'Relire' : 'Commencer'}
      aside={day.isPrayed ? 'Priée aujourd’hui' : 'Environ 15 min'}
    />
  );
}

function DayRow({ lectio, isToday }: { readonly lectio: LectioOfDay; readonly isToday: boolean }) {
  const { date, meditation, reference } = lectio;
  const { isPrayed } = readDayLectio(useDiary(), date);
  const open = useOpenDay();
  const title = meditation?.title ?? DAY_GOSPEL;
  const text = [reference, isPrayed && 'priée'].filter(Boolean).join(', ');
  const spokenDate = `${formatLongDate(date, false)}${isToday ? ', aujourd’hui' : ''}`;
  return (
    <Row
      title={title}
      text={text}
      accessibilityLabel={[`${spokenDate} : ${title}`, text].filter(Boolean).join(', ')}
      before={
        <RowDate day={Number(date.slice(8))}>
          <AppText
            type="tab"
            family={isToday ? FONT.touchStrong : FONT.touch}
            tone={isToday ? 'rubric' : 'inkSoft'}
          >
            {formatShortWeekday(date)}
          </AppText>
        </RowDate>
      }
      onPress={() => open(lectio)}
    />
  );
}

function Further({ onAbout }: { readonly onAbout: () => void }) {
  const router = useRouter();
  const diary = useDiary();
  const { day } = diary.lectio;
  const plan = isNewLectio(diary)
    ? `Un plan de ${LECTIO_DAYS} jours, à son rythme`
    : day > LECTIO_DAYS
      ? 'Plan terminé'
      : `Jour ${day} sur ${LECTIO_DAYS}`;
  return (
    <>
      <SectionTitle>Aller plus loin</SectionTitle>
      <RowGroup>
        <Row title="Lire toute la Bible" text={plan} onPress={() => router.navigate('/lectio/plan')} />
        <Row title="D’où viennent ces textes" onPress={onAbout} />
      </RowGroup>
    </>
  );
}

const styles = StyleSheet.create({
  presentation: { paddingTop: SPACE[4] },
  about: { gap: SPACE[4], paddingBottom: SPACE[4] },
});
