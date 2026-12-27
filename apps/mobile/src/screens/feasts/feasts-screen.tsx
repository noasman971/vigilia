import { useRouter } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { nameDay } from '../../companion/texts';
import { useDayWords } from '../../companion/use-texts';
import { useContentState } from '../../content/content-context';
import { Engraving } from '../../gravures/engraving';
import { useEngine } from '../../liturgy/engine-context';
import { useToday } from '../../liturgy/use-today';
import { RADIUS } from '../../theme/tokens';
import { useDayGround } from '../../theme/use-ground';
import { ColorDot } from '../../ui/color-dot';
import { formatLongDate } from '../../ui/liturgical-words';
import { PageHeader, ScrollPage, SectionTitle } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Row, RowDate, RowGroup } from '../../ui/rows';
import { Screen } from '../../ui/screen';
import { useFeastPicture } from './use-feast-picture';
import { useOpenFeast } from './use-open-feast';
import { formatMonth } from '../calendar/calendar-months';
import { groupByMonth, loadComingFeasts, writeDistance, type ComingFeast } from './feast-months';

const DOT = 10;

/** Grandes fêtes des douze prochains mois ; une fête ouvre sa messe. */
export function FeastsScreen() {
  const { state } = useContentState();
  const today = useToday();
  return state.status === 'ready' ? <FeastsPage key={today} today={today} /> : <Screen />;
}

function FeastsPage({ today }: { readonly today: string }) {
  const router = useRouter();
  const hasFrench = useDayWords() !== null;
  const months = groupByMonth(useComingFeasts(today));
  return (
    <ScrollPage
      bottom="alone"
      header={
        <PageHeader title="Grandes fêtes">
          {!hasFrench && (
            <RoundButton
              icon="calendar"
              label="Ouvrir le calendrier"
              onPress={() => router.navigate('/calendrier')}
            />
          )}
        </PageHeader>
      }
    >
      {months.map(({ month, feasts }) => (
        <Fragment key={month}>
          <SectionTitle>{formatMonth(month)}</SectionTitle>
          <RowGroup>
            {feasts.map((feast) => (
              <FeastRow key={feast.date} feast={feast} today={today} />
            ))}
          </RowGroup>
        </Fragment>
      ))}
    </ScrollPage>
  );
}

/** Fêtes trouvées jusqu'ici ; la liste s'allonge pendant le calcul de l'année. */
function useComingFeasts(today: string): readonly ComingFeast[] {
  const engine = useEngine();
  const [feasts, setFeasts] = useState<readonly ComingFeast[]>([]);
  useEffect(() => {
    const signal = { aborted: false };
    void loadComingFeasts(engine, { today, signal, onFound: setFeasts });
    return () => {
      signal.aborted = true;
    };
  }, [engine, today]);
  return feasts;
}

function FeastRow({ feast, today }: { readonly feast: ComingFeast; readonly today: string }) {
  const openFeast = useOpenFeast(today);
  const { ink } = useDayGround(feast.color);
  const { date, color } = feast;
  const frenchTitle = nameDay(useDayWords(), date);
  const title = frenchTitle ?? feast.title;
  const gravure = useFeastPicture(feast.title);
  const distance = writeDistance(feast);
  return (
    <Row
      title={title}
      titleLanguage={frenchTitle === null ? 'la' : 'fr'}
      text={distance}
      accessibilityLabel={`${title}, ${formatLongDate(date)}, ${distance}`}
      before={
        <RowDate day={Number(date.slice(8))}>
          {color !== null && <ColorDot color={color} size={DOT} />}
        </RowDate>
      }
      after={
        gravure === null ? null : (
          <Engraving name={gravure === 'etienne' ? 'vignette' : gravure} ink={ink} style={styles.picture} />
        )
      }
      onPress={() => openFeast(date)}
    />
  );
}

const styles = StyleSheet.create({
  picture: { width: 46, height: 46, borderRadius: RADIUS.medium },
});
