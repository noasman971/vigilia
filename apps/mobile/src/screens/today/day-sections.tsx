import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { nameDay } from '../../companion/texts';
import { useDayWords, useDevotions, useExamination } from '../../companion/use-texts';
import { describeGospelPlace, matchGospel } from '../../liturgy/gospel-name';
import { findGospelGravure } from '../../gravures/choose-gravure';
import { describeDayLines } from '../../liturgy/day-line';
import type { DayView } from '../../liturgy/day-view';
import type { CelebrationName } from '../../liturgy/celebration-name';
import { usePhoneHour } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ColorDot } from '../../ui/color-dot';
import { capitalize, formatLongDate } from '../../ui/liturgical-words';
import { SectionTitle } from '../../ui/page';
import { PictureBand, PictureCard, PicturePair, PictureRow } from '../../ui/picture-cards';
import { Touchable } from '../../ui/touchable';
import { describeMassCount, MISSING_TITLE_TEXT } from '../calendar/day-words';
import { ANGELUS_ADDRESS, isEvening, selectNightHour, writeHourAddress } from './day-moment';
import { chooseDayGravure, nameDayCard } from './day-picture';
import { useDayLectioSummary, usePlanSummary } from '../lectio/use-lectio';
import { nameHour } from '../office/hours';
import { findSaintPicture } from '../saints/saint-pictures';
import type { TodayContent } from './today-content';
import { useAngelus } from './use-angelus';

const MASS_TITLES: Readonly<Record<CelebrationName, string>> = {
  Messe: 'La messe du jour',
  'Action liturgique': 'L’action liturgique',
  'Vigile pascale': 'La vigile pascale',
};
/** Point du calice à garder au même point du cadre. */
const CHALICE_FOCUS = [50, 30] as const;

type TodaySectionProps = {
  /** Le jour montré : aujourd'hui, ou celui choisi dans le calendrier. */
  readonly today: TodayContent;
  readonly isToday: boolean;
};

/** « Aujourd'hui », ou la date du jour choisi : la messe, l'évangile et la fête. */
export function TodaySection({ today, isToday }: TodaySectionProps) {
  const router = useRouter();
  const grounds = {
    black: useSectionGround('black'),
    red: useSectionGround('red'),
    gold: useSectionGround('gold'),
  };
  const { day, celebration, gospelReference } = today;
  const words = useDayWords();
  const known = matchGospel(words?.gospels[day.date], gospelReference);
  const gospelName = (known ?? describeGospelPlace(gospelReference))?.reference;
  const saint = useDevotions().saints.find((known) => known.day === day.date.slice(5)) ?? null;
  const massCount = describeMassCount(day);
  const params = { date: day.date };
  return (
    <>
      <SectionTitle>{isToday ? 'Aujourd’hui' : formatLongDate(day.date)}</SectionTitle>
      <PictureBand
        gravure="calice"
        focus={CHALICE_FOCUS}
        ground={grounds.black}
        title={MASS_TITLES[celebration]}
        text={
          massCount === null ? 'Selon le missel de 1962' : `${capitalize(massCount)}, selon le missel de 1962`
        }
        onPress={() => router.navigate({ pathname: '/messe', params })}
      />
      <PicturePair>
        <PictureCard
          gravure={findGospelGravure(gospelReference ?? '') ?? 'ev-mt'}
          ground={grounds.red}
          title="L’évangile du jour"
          text={gospelName ?? gospelReference ?? 'Dans la messe'}
          textLanguage={gospelName === undefined && gospelReference !== null ? 'la' : 'fr'}
          onPress={() => router.navigate({ pathname: '/evangile', params })}
        />
        {saint !== null ? (
          <PictureCard
            gravure={findSaintPicture(saint.day) ?? 'f-toussaint'}
            ground={grounds.gold}
            title="Le saint du jour"
            text={saint.name}
            onPress={() => router.navigate({ pathname: '/saint/[jour]', params: { jour: saint.day } })}
          />
        ) : (
          <PictureCard
            gravure={chooseDayGravure(day)}
            ground={grounds.gold}
            title={nameDayCard(day)}
            text={day.title}
            textLanguage="la"
            onPress={() => router.navigate({ pathname: '/messe', params })}
          />
        )}
      </PicturePair>
      {isToday && <LectioBand />}
    </>
  );
}

/** La lectio d'aujourd'hui, sinon où en est le plan : elle suit la personne, pas le jour choisi dans la carte. */
function LectioBand() {
  const router = useRouter();
  const ground = useSectionGround('brown');
  const [dayLectio, plan] = [useDayLectioSummary(), usePlanSummary()];
  const lectio = dayLectio ?? plan;
  if (lectio === null) return null;
  return (
    <View style={styles.lectio}>
      <PictureBand
        gravure={lectio.gravure}
        focus={[50, 35]}
        ground={ground}
        title="Lectio divina"
        text={lectio.text}
        onPress={() => router.navigate('/lectio')}
      />
    </View>
  );
}

/** « Le matin » ou « Le soir » : trois prières de ce moment. */
export function MomentSection({ date }: { readonly date: string }) {
  const phoneHour = usePhoneHour();
  return isEvening(phoneHour) ? (
    <EveningRows date={date} phoneHour={phoneHour} />
  ) : (
    <MorningRows date={date} />
  );
}

function MorningRows({ date }: { readonly date: string }) {
  const router = useRouter();
  const angelus = useAngelus();
  const [azure, gold, green] = [
    useSectionGround('azure'),
    useSectionGround('gold'),
    useSectionGround('green'),
  ];
  return (
    <>
      <SectionTitle>Le matin</SectionTitle>
      <PictureRow
        gravure="matinee"
        ground={azure}
        title="Prière du matin"
        text="Pour offrir sa journée"
        onPress={() => router.navigate({ pathname: '/moment/[id]', params: { id: 'matin' } })}
      />
      <PictureRow
        gravure="choeur"
        ground={gold}
        title="Laudes"
        text="La louange de l’aurore"
        onPress={() => router.navigate(writeHourAddress(date, 'lauds'))}
      />
      {angelus !== null ? (
        <PictureRow
          gravure="cloche"
          ground={green}
          title={angelus}
          text="Matin, midi et soir"
          onPress={() => router.navigate(ANGELUS_ADDRESS)}
        />
      ) : (
        <PictureRow
          gravure="chapelet"
          ground={green}
          title="Chapelet"
          text="Les mystères du jour"
          onPress={() => router.navigate('/chapelet')}
        />
      )}
    </>
  );
}

function EveningRows({ date, phoneHour }: { readonly date: string; readonly phoneHour: number }) {
  const router = useRouter();
  const [azure, gold, purple] = [
    useSectionGround('azure'),
    useSectionGround('gold'),
    useSectionGround('purple'),
  ];
  const hour = selectNightHour(phoneHour);
  const hasExamination = useExamination() !== null;
  return (
    <>
      <SectionTitle>Le soir</SectionTitle>
      <PictureRow
        gravure="soir"
        ground={azure}
        title="Prière du soir"
        text="Pour finir la journée avec Dieu"
        onPress={() => router.navigate({ pathname: '/moment/[id]', params: { id: 'soir' } })}
      />
      <PictureRow
        gravure="choeur"
        ground={gold}
        title={nameHour(hour)}
        text={hour === 'compline' ? 'La dernière heure de l’office' : 'La nuit'}
        onPress={() => router.navigate(writeHourAddress(date, hour))}
      />
      {hasExamination ? (
        <PictureRow
          gravure="beichte"
          ground={purple}
          title="Examen de conscience"
          // Rien de ce qui est coché : l'accueil se voit par-dessus l'épaule.
          text="Commandements, préceptes, péchés capitaux"
          onPress={() => router.navigate('/examen')}
        />
      ) : (
        <PictureRow
          gravure="chapelet"
          ground={purple}
          title="Chapelet"
          text="Les mystères du jour"
          onPress={() => router.navigate('/chapelet')}
        />
      )}
    </>
  );
}

type TomorrowSectionProps = {
  readonly day: DayView;
  /** Vrai : c'est demain, et non le lendemain d'un autre jour choisi. */
  readonly isTomorrow: boolean;
};

/** « Le lendemain » : sa fête et sa couleur ; il ouvre sa messe, pour la préparer la veille. */
export function TomorrowSection({ day, isTomorrow }: TomorrowSectionProps) {
  const router = useRouter();
  const lines = describeDayLines(day);
  const spoken = lines.map((line) => line.spoken);
  const title = day.title === '' ? MISSING_TITLE_TEXT : day.title;
  const frenchTitle = nameDay(useDayWords(), day.date);
  return (
    <>
      <SectionTitle>Le lendemain</SectionTitle>
      <Touchable
        accessibilityLabel={[isTomorrow ? 'Demain' : formatLongDate(day.date), title, ...spoken].join(', ')}
        onPress={() => router.navigate({ pathname: '/messe', params: { date: day.date } })}
        style={styles.tomorrow}
      >
        {day.color !== null && (
          <View style={styles.tomorrowDot}>
            <ColorDot color={day.color.color} />
          </View>
        )}
        <View style={styles.tomorrowWords}>
          <AppText type="ui" family={FONT.touchStrong} language={day.title === '' ? 'fr' : 'la'}>
            {title}
          </AppText>
          <AppText type="small" family={FONT.text} tone="inkSoft" numerals="lining">
            {frenchTitle ?? lines.map((line) => line.written).join(' · ')}
          </AppText>
        </View>
      </Touchable>
    </>
  );
}

const styles = StyleSheet.create({
  lectio: { paddingTop: SPACE[3] },
  tomorrowDot: { paddingTop: SPACE[2] },
  tomorrowWords: { flex: 1, gap: SPACE[1] },
  tomorrow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: SPACE[2],
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[2],
  },
});
