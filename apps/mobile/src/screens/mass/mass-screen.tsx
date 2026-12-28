import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ChosenPageProvider } from '../../accessibility/chosen-page';
import { useContentState, type ContentState } from '../../content/content-context';
import { useMassWords } from '../../companion/use-texts';
import { useEngine } from '../../liturgy/engine-context';
import { useSettings } from '../../preferences/settings-context';
import { Screen } from '../../ui/screen';
import { readMassContent, type MassContent } from './mass-content';
import { MassFailure } from './mass-failure';
import { formatMassKey } from './mass-place';
import { MassReading } from './mass-reading';
import { readMassRequest, type FollowedMass } from './mass-request';
import { readPlaceRequest } from './requested-place';
import { useFollowedMass } from './use-followed-mass';

type ReadyContent = Extract<ContentState, { status: 'ready' }>;

type MassParams = { date?: string; messe?: string; partie?: string; ligne?: string };

/** Messe d'un jour : `/messe?date=2026-12-25&messe=2`, ou celle d'aujourd'hui. */
export function MassScreen() {
  const { state } = useContentState();
  // Le temps de l'installation, l'app montre son écran d'installation ; ici, seulement le fond.
  return (
    <Screen>
      {state.status === 'ready' && (
        <ChosenPageProvider>
          <FollowedMassPage state={state} />
        </ChosenPageProvider>
      )}
    </Screen>
  );
}

function FollowedMassPage({ state }: { readonly state: ReadyContent }) {
  const { date: askedDate, messe, partie, ligne } = useLocalSearchParams<MassParams>();
  const followed = useFollowedMass(readMassRequest({ date: askedDate, messe }));
  // La même demande garde son identité d'un rendu à l'autre : la page n'y va qu'une fois.
  const placeRequest = useMemo(() => readPlaceRequest({ partie, ligne }), [partie, ligne]);
  const mass = usePreparedMass(state, followed);
  if (mass.status === 'failed') return <MassFailure mass={mass} />;
  // Une autre messe est une autre page : elle s'ouvre en haut, avec ses propres sauts.
  return (
    <MassReading
      key={formatMassKey(mass.heading)}
      mass={mass}
      keepsPreviousVersion={state.keptPreviousVersion}
      placeRequest={placeRequest}
    />
  );
}

/** Messe préparée une fois ; seuls les réglages qui changent les blocs la font refaire. */
function usePreparedMass({ content }: ReadyContent, followed: FollowedMass): MassContent {
  const engine = useEngine();
  const words = useMassWords();
  const { settings } = useSettings();
  const { showRubrics, showVerseNumbers, showLowMassPrayers, popeName, bishopName, language } = settings;
  return useMemo(
    () =>
      readMassContent({ engine, data: content.data, texts: content.texts, words }, followed, {
        ...{ showRubrics, showVerseNumbers, showLowMassPrayers, popeName, bishopName, language },
      }),
    [
      engine,
      content,
      words,
      followed,
      showRubrics,
      showVerseNumbers,
      showLowMassPrayers,
      popeName,
      bishopName,
      language,
    ],
  );
}
