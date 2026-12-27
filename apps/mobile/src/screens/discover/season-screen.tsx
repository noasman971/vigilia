import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { nameDay } from '../../companion/texts';
import { useDayWords, useDevotions } from '../../companion/use-texts';
import { Engraving } from '../../gravures/engraving';
import { nameCelebrationOf } from '../../liturgy/celebration-name';
import type { GreatFeast } from '../../liturgy/great-feasts';
import { useLibrary } from '../../library/library-context';
import { useGospelName } from '../gospel/use-gospel-name';
import { useTodayView } from '../../liturgy/use-today-view';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS } from '../../theme/tokens';
import { useDayGround } from '../../theme/use-ground';
import { ColorDot } from '../../ui/color-dot';
import { CoverHeader, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowDate, RowGroup } from '../../ui/rows';
import { linkToPassage } from '../bible/bible-address';
import { formatReference } from '../bible/reference';
import { countDays } from '../../churches/church-times';
import { writeDistance } from '../feasts/feast-months';
import { useFeastPicture } from '../feasts/use-feast-picture';
import { useOpenFeast } from '../feasts/use-open-feast';
import { describeFeastDelay } from './coming-feasts';
import { describeSeason, isNearChristmas } from './season-page';
import { useComingFeasts } from './use-coming-feasts';

/** Fêtes annoncées sur cette page ; toutes les autres sont dans « Grandes fêtes ». */
const FEAST_COUNT = 3;

/** Le temps liturgique : la messe et l'évangile d'aujourd'hui, puis les prochaines grandes fêtes. */
export function SeasonScreen() {
  const router = useRouter();
  const { date, day } = useTodayView();
  const { title, gravure } = describeSeason(date);
  const ground = useDayGround(day?.color?.color ?? null);
  const celebration = nameCelebrationOf(day);
  const words = useDayWords();
  const frenchTitle = nameDay(words, date);
  const gospelName = useGospelName(date);
  const saint = useDevotions()?.saints.find((known) => known.day === date.slice(5)) ?? null;
  const feasts = useComingFeasts(date, FEAST_COUNT);
  return (
    <ScrollPage bottom="alone" isFullBleed>
      <CoverHeader
        title={title}
        text={frenchTitle ?? undefined}
        gravure={gravure}
        focus={[50, 30]}
        ground={ground}
      />
      <SectionTitle>Aujourd’hui</SectionTitle>
      <RowGroup>
        <Row
          title={celebration === 'Messe' ? 'La messe du jour' : celebration}
          text={words === null ? day?.title : 'Selon le missel de 1962'}
          textLanguage={words === null ? 'la' : 'fr'}
          onPress={() => router.dismissTo({ pathname: '/messe', params: { date } })}
        />
        <Row
          title="L’évangile du jour"
          text={words === null ? undefined : (gospelName ?? 'Dans la messe')}
          onPress={() => router.navigate('/evangile')}
        />
        {saint !== null && (
          <Row
            title={saint.name}
            text={saint.detail}
            onPress={() => router.navigate({ pathname: '/saint/[jour]', params: { jour: saint.day } })}
          />
        )}
      </RowGroup>
      {words !== null && isNearChristmas(date) && <NativityPassages />}
      {feasts.length > 0 && (
        <>
          <SectionTitle>{words === null ? 'Prochaines fêtes' : 'À venir'}</SectionTitle>
          <RowGroup>
            {feasts.map((feast) => (
              <FeastRow key={feast.date} feast={feast} today={date} />
            ))}
          </RowGroup>
        </>
      )}
    </ScrollPage>
  );
}

function FeastRow({ feast, today }: { readonly feast: GreatFeast; readonly today: string }) {
  const openFeast = useOpenFeast(today);
  const { name } = useAppTheme();
  const { date, title, color } = feast;
  const frenchTitle = nameDay(useDayWords(), date);
  const { ink } = useDayGround(color);
  const picture = useFeastPicture(title);
  const gravure = name === 'church' ? null : picture;
  return (
    <Row
      title={frenchTitle ?? title}
      titleLanguage={frenchTitle === null ? 'la' : 'fr'}
      text={
        frenchTitle === null
          ? describeFeastDelay(date, today)
          : writeDistance({ date, daysAhead: countDays(today, date) })
      }
      before={
        <RowDate day={Number(date.slice(8))}>
          {color !== null && <ColorDot color={color} size={frenchTitle === null ? undefined : 10} />}
        </RowDate>
      }
      after={
        gravure === null ? (
          frenchTitle === null ? undefined : null
        ) : (
          <Engraving name={gravure} ink={ink} style={styles.picture} />
        )
      }
      onPress={() => openFeast(date)}
    />
  );
}

/** Récits de la Nativité, aux numéros de la Vulgate. */
const NATIVITY = [
  { title: 'L’annonce à Joseph', book: 'mt', chapter: 1, verse: 18 },
  { title: 'Les bergers à la crèche', book: 'lc', chapter: 2, verse: 15 },
  { title: 'Siméon et Anne', book: 'lc', chapter: 2, verse: 33 },
  { title: 'L’adoration des mages', book: 'mt', chapter: 2, verse: 1 },
  { title: 'La fuite en Égypte', book: 'mt', chapter: 2, verse: 13 },
  { title: 'Le Verbe s’est fait chair', book: 'jn', chapter: 1, verse: 1 },
] as const;

function NativityPassages() {
  const router = useRouter();
  const bible = useLibrary()?.bibles.find(({ language }) => language === 'fr')?.id;
  const books = useLibrary()?.books ?? [];
  if (bible === undefined) return null;
  return (
    <>
      <SectionTitle>Lire la Nativité</SectionTitle>
      <RowGroup>
        {NATIVITY.map(({ title, book: id, chapter, verse }) => {
          const book = books.find((known) => known.id === id);
          return (
            <Row
              key={title}
              title={title}
              text={book === undefined ? undefined : formatReference(book, chapter, [verse])}
              onPress={() => router.dismissTo(linkToPassage({ bible, book: id, chapter }, verse))}
            />
          );
        })}
      </RowGroup>
    </>
  );
}

const styles = StyleSheet.create({ picture: { width: 46, height: 46, borderRadius: RADIUS.medium } });
