import { useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo } from 'react';
import { ChosenPageProvider } from '../../accessibility/chosen-page';
import { useContentState, type ContentState } from '../../content/content-context';
import { useCanonPeople } from '../../dioceses/use-canon-people';
import { useEngine } from '../../liturgy/engine-context';
import { useSettings } from '../../preferences/settings-context';
import { Screen } from '../../ui/screen';
import { FailureNote } from '../installation/failure-note';
import { HourChoiceProvider } from './hour-choice';
import { readHourContent, type HourContent } from './hour-content';
import { HourHeadPage } from './hour-head-page';
import { announceHour } from './hour-heading';
import { formatHourKey, type HourAddress } from './hour-place';
import { HourReading } from './hour-reading';
import { readHourRequest } from './hour-request';
import { useFollowedHour } from './use-followed-hour';

/** Phrase de `docs/parcours-utilisateur.md`, « États ». */
const HOUR_FAILED_TEXT = 'Nous n’avons pas pu préparer cette heure.';

type ReadyContent = Extract<ContentState, { status: 'ready' }>;

type HourParams = { date?: string; heure?: string; livre?: string };

/**
 * Office : une heure du jour, `/office?heure=complies`, et les huit heures sous son titre. Le Petit Office de la Sainte
 * Vierge s'y lit de même : `/office?livre=vierge`.
 */
export function OfficeScreen() {
  const { state } = useContentState();
  // Le temps de l'installation, l'app montre son écran d'installation ; ici, seulement le fond.
  return (
    <Screen>
      {state.status === 'ready' && (
        <ChosenPageProvider>
          <FollowedHourPage state={state} />
        </ChosenPageProvider>
      )}
    </Screen>
  );
}

function FollowedHourPage({ state }: { readonly state: ReadyContent }) {
  const { date, heure, livre } = useLocalSearchParams<HourParams>();
  const { shown, show } = useFollowedHour(readHourRequest({ date, heure, livre }));
  const hour = usePreparedHour(state, shown);
  return (
    <HourChoiceProvider shown={shown} onShow={show}>
      <HourView address={shown} hour={hour} keepsPreviousVersion={state.keptPreviousVersion} />
    </HourChoiceProvider>
  );
}

type HourViewProps = {
  readonly address: HourAddress;
  /** `null` : pas encore composée. */
  readonly hour: HourContent | null;
  readonly keepsPreviousVersion: boolean;
};

function HourView({ address, hour, keepsPreviousVersion }: HourViewProps) {
  if (hour?.status === 'ready') {
    // Une autre heure est une autre page : elle s'ouvre en haut, avec ses propres sauts.
    return (
      <HourReading key={formatHourKey(address)} hour={hour} keepsPreviousVersion={keepsPreviousVersion} />
    );
  }
  return (
    <HourHeadPage
      heading={hour?.heading ?? announceHour(address)}
      keepsPreviousVersion={keepsPreviousVersion}
    >
      {hour !== null && <FailureNote sentence={HOUR_FAILED_TEXT} detail={hour.detail} />}
    </HourHeadPage>
  );
}

/**
 * Heure composée une fois ; seuls les réglages qui changent les blocs la font refaire. À l'ouverture de l'onglet, la
 * tête paraît d'abord : la composition ne retarde pas la première image.
 */
function usePreparedHour({ content }: ReadyContent, { date, hour, book }: HourAddress): HourContent | null {
  const engine = useEngine();
  const { showRubrics, showVerseNumbers } = useSettings().settings;
  const { popeName, bishopName } = useCanonPeople();
  const isHeadShown = useDeferredValue(true, false);
  return useMemo(
    () =>
      isHeadShown
        ? readHourContent(
            { engine, data: content.data, texts: content.texts },
            { date, hour, book },
            {
              ...{ showRubrics, showVerseNumbers, popeName, bishopName },
            },
          )
        : null,
    [isHeadShown, engine, content, date, hour, book, showRubrics, showVerseNumbers, popeName, bishopName],
  );
}
