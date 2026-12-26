import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { findGospelGravure } from '../../gravures/choose-gravure';
import { describeDayLines } from '../../liturgy/day-line';
import type { DayView } from '../../liturgy/day-view';
import type { CelebrationName } from '../../liturgy/celebration-name';
import { usePhoneHour } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { capitalize } from '../../ui/liturgical-words';
import { SectionTitle } from '../../ui/page';
import { PictureBand, PictureCard, PicturePair, PictureRow } from '../../ui/picture-cards';
import { Touchable } from '../../ui/touchable';
import { describeMassCount, MISSING_TITLE_TEXT } from '../calendar/day-words';
import { DayLines } from './day-lines';
import { hasAngelusText, isEvening, selectNightHour, writeHourAddress } from './day-moment';
import { chooseDayGravure, nameDayCard } from './day-picture';
import { nameHour } from '../office/hours';
import type { TodayContent } from './today-content';

const MASS_TITLES: Readonly<Record<CelebrationName, string>> = {
  Messe: 'La messe du jour',
  'Action liturgique': 'L’action liturgique',
  'Vigile pascale': 'La vigile pascale',
};
/** Point du calice à garder au même point du cadre. */
const CHALICE_FOCUS = [50, 30] as const;

/** « Aujourd'hui » : la messe, l'évangile et la fête. */
export function TodaySection({ today }: { readonly today: TodayContent }) {
  const router = useRouter();
  const grounds = {
    black: useSectionGround('black'),
    red: useSectionGround('red'),
    gold: useSectionGround('gold'),
  };
  const { day, celebration, gospelReference } = today;
  const massCount = describeMassCount(day);
  const params = { date: day.date };
  return (
    <>
      <SectionTitle>Aujourd’hui</SectionTitle>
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
          text={gospelReference ?? 'Dans la messe'}
          textLanguage={gospelReference === null ? 'fr' : 'la'}
          onPress={() => router.navigate({ pathname: '/evangile', params })}
        />
        <PictureCard
          gravure={chooseDayGravure(day)}
          ground={grounds.gold}
          title={nameDayCard(day)}
          text={day.title}
          textLanguage="la"
          onPress={() => router.navigate({ pathname: '/messe', params })}
        />
      </PicturePair>
    </>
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
        onPress={() => router.navigate('/priere/matin')}
      />
      <PictureRow
        gravure="choeur"
        ground={gold}
        title="Laudes"
        text="La louange de l’aurore"
        onPress={() => router.navigate(writeHourAddress(date, 'lauds'))}
      />
      {hasAngelusText(date) ? (
        <PictureRow
          gravure="cloche"
          ground={green}
          title="Regina cæli"
          text="Matin, midi et soir"
          onPress={() => router.navigate('/angelus')}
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
  return (
    <>
      <SectionTitle>Le soir</SectionTitle>
      <PictureRow
        gravure="soir"
        ground={azure}
        title="Prière du soir"
        text="Pour finir la journée avec Dieu"
        onPress={() => router.navigate('/priere/soir')}
      />
      <PictureRow
        gravure="choeur"
        ground={gold}
        title={nameHour(hour)}
        text={hour === 'compline' ? 'La dernière heure de l’office' : 'La nuit'}
        onPress={() => router.navigate(writeHourAddress(date, hour))}
      />
      <PictureRow
        gravure="chapelet"
        ground={purple}
        title="Chapelet"
        text="Les mystères du jour"
        onPress={() => router.navigate('/chapelet')}
      />
    </>
  );
}

/** « Le lendemain » : sa fête et sa couleur ; il ouvre sa messe, pour la préparer la veille. */
export function TomorrowSection({ day }: { readonly day: DayView }) {
  const router = useRouter();
  const spoken = describeDayLines(day).map((line) => line.spoken);
  const title = day.title === '' ? MISSING_TITLE_TEXT : day.title;
  return (
    <>
      <SectionTitle>Le lendemain</SectionTitle>
      <Touchable
        accessibilityLabel={['Demain', title, ...spoken].join(', ')}
        onPress={() => router.navigate({ pathname: '/messe', params: { date: day.date } })}
        style={styles.tomorrow}
      >
        <AppText type="ui" family={FONT.touchStrong} language={day.title === '' ? 'fr' : 'la'}>
          {title}
        </AppText>
        <View>
          <DayLines day={day} />
        </View>
      </Touchable>
    </>
  );
}

const styles = StyleSheet.create({
  tomorrow: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingVertical: SPACE[2] },
});
