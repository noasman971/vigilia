import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { useReadingColumn } from '../../reading/use-reading-column';
import { SPACE } from '../../theme/tokens';
import { BelowStatusBar } from '../../ui/screen';
import { MASS_FAILED_TEXT } from '../../ui/year-notice';
import { FailureNote } from '../installation/failure-note';
import { MassActionsProvider } from './mass-actions';
import type { FailedMass } from './mass-content';
import { MassHeadingView } from './mass-heading-view';

/** Messe qui ne se prépare pas : la tête de la page si elle se calcule, ce qui se passe, et quoi faire. */
export function MassFailure({ mass }: { readonly mass: FailedMass }) {
  const router = useRouter();
  const { tabSpace } = useBottomSpace();
  const { paddingLeft, paddingRight } = useReadingColumn();
  const room = { paddingTop: SPACE[3], paddingBottom: tabSpace + SPACE[6], paddingLeft, paddingRight };
  const ignore = () => undefined;
  const actions = {
    chooseMass: (massNumber: number) => router.setParams({ messe: String(massNumber) }),
    ...{ openSource: ignore, toggleFold: ignore, showLatinOnly: ignore },
  };
  return (
    <MassActionsProvider value={actions}>
      <BelowStatusBar>
        <ScrollView contentContainerStyle={room}>
          {mass.heading !== null && <MassHeadingView heading={mass.heading} />}
          <FailureNote sentence={MASS_FAILED_TEXT} detail={mass.detail} />
        </ScrollView>
      </BelowStatusBar>
    </MassActionsProvider>
  );
}
