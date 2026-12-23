import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useContentState, type ContentState } from '../../content/content-context';
import { useEngine } from '../../liturgy/engine-context';
import { useSettings } from '../../preferences/settings-context';
import { Screen } from '../../ui/screen';
import { ChosenMassProvider } from './chosen-mass';
import { readMassContent, type MassContent } from './mass-content';
import { MassFailure } from './mass-failure';
import { MassReading } from './mass-reading';
import { readMassRequest, type FollowedMass } from './mass-request';
import { useFollowedMass } from './use-followed-mass';

type ReadyContent = Extract<ContentState, { status: 'ready' }>;

/** Messe d'un jour : `/messe?date=2026-12-25&messe=2`, ou celle d'aujourd'hui. */
export function MassScreen() {
  const { state } = useContentState();
  // Le temps de l'installation, l'app montre son écran d'installation ; ici, seulement le fond.
  return (
    <Screen>
      {state.status === 'ready' && (
        <ChosenMassProvider>
          <FollowedMassPage state={state} />
        </ChosenMassProvider>
      )}
    </Screen>
  );
}

function FollowedMassPage({ state }: { readonly state: ReadyContent }) {
  const followed = useFollowedMass(
    readMassRequest(useLocalSearchParams<{ date?: string; messe?: string }>()),
  );
  const mass = usePreparedMass(state, followed);
  if (mass.status === 'failed') return <MassFailure mass={mass} />;
  const { date, massNumber } = mass.heading;
  // Une autre messe est une autre page : elle s'ouvre en haut, avec ses propres sauts.
  return (
    <MassReading key={`${date}|${massNumber}`} mass={mass} keepsPreviousVersion={state.keptPreviousVersion} />
  );
}

/** Messe préparée une fois ; seuls les réglages qui changent les blocs la font refaire. */
function usePreparedMass({ content }: ReadyContent, followed: FollowedMass): MassContent {
  const engine = useEngine();
  const { showRubrics, showVerseNumbers, popeName, bishopName } = useSettings().settings;
  return useMemo(
    () =>
      readMassContent({ engine, data: content.data, texts: content.texts }, followed, {
        ...{ showRubrics, showVerseNumbers, popeName, bishopName },
      }),
    [engine, content, followed, showRubrics, showVerseNumbers, popeName, bishopName],
  );
}
