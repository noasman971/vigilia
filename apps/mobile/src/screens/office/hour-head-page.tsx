import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { PreviousVersionRow } from '../../reading/page-lines';
import { useReadingColumn } from '../../reading/use-reading-column';
import { SPACE } from '../../theme/tokens';
import { BelowStatusBar } from '../../ui/screen';
import type { HourHeading } from './hour-heading';
import { HourHeadingView } from './hour-heading-view';

type HourHeadPageProps = {
  readonly heading: HourHeading;
  readonly keepsPreviousVersion: boolean;
  readonly children?: ReactNode;
};

/**
 * Page d'une heure dont le texte n'est pas là : sa tête, à la place exacte qu'elle a dans la page de lecture. Seule, le
 * temps que le moteur compose l'heure ; avec un message, si elle ne se prépare pas.
 */
export function HourHeadPage({ heading, keepsPreviousVersion, children }: HourHeadPageProps) {
  const { tabSpace } = useBottomSpace();
  const { paddingLeft, paddingRight } = useReadingColumn();
  const room = { paddingTop: SPACE[3], paddingBottom: tabSpace + SPACE[6], paddingLeft, paddingRight };
  return (
    <BelowStatusBar>
      <ScrollView contentContainerStyle={room}>
        {keepsPreviousVersion && <PreviousVersionRow />}
        <HourHeadingView heading={heading} />
        {children}
      </ScrollView>
    </BelowStatusBar>
  );
}
