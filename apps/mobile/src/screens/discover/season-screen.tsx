import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { findFeastGravure } from '../../gravures/choose-gravure';
import { Engraving } from '../../gravures/engraving';
import { nameCelebrationOf } from '../../liturgy/celebration-name';
import type { GreatFeast } from '../../liturgy/great-feasts';
import { useTodayView } from '../../liturgy/use-today-view';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS } from '../../theme/tokens';
import { useDayGround } from '../../theme/use-ground';
import { ColorDot } from '../../ui/color-dot';
import { CoverHeader, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowDate, RowGroup } from '../../ui/rows';
import { describeFeastDelay } from './coming-feasts';
import { describeSeason } from './season-page';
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
  const feasts = useComingFeasts(date, FEAST_COUNT);
  return (
    <ScrollPage bottom="alone" isFullBleed>
      <CoverHeader title={title} gravure={gravure} focus={[50, 30]} ground={ground} />
      <SectionTitle>Aujourd’hui</SectionTitle>
      <RowGroup>
        <Row
          title={celebration === 'Messe' ? 'La messe du jour' : celebration}
          text={day?.title}
          textLanguage="la"
          onPress={() => router.dismissTo({ pathname: '/messe', params: { date } })}
        />
        <Row title="L’évangile du jour" onPress={() => router.navigate('/evangile')} />
      </RowGroup>
      {feasts.length > 0 && (
        <>
          <SectionTitle>Prochaines fêtes</SectionTitle>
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
  const router = useRouter();
  const { name } = useAppTheme();
  const { date, title, color } = feast;
  const { ink } = useDayGround(color);
  const gravure = name === 'church' ? null : findFeastGravure(title);
  return (
    <Row
      title={title}
      titleLanguage="la"
      text={describeFeastDelay(date, today)}
      before={<RowDate day={Number(date.slice(8))}>{color !== null && <ColorDot color={color} />}</RowDate>}
      after={gravure === null ? undefined : <Engraving name={gravure} ink={ink} style={styles.picture} />}
      onPress={() => router.dismissTo({ pathname: '/messe', params: { date } })}
    />
  );
}

const styles = StyleSheet.create({ picture: { width: 52, height: 52, borderRadius: RADIUS.medium } });
