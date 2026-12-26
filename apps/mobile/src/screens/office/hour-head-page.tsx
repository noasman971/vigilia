import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { PreviousVersionRow } from '../../reading/page-lines';
import { widenColumn } from '../../reading/reading-column';
import { useReadingColumn } from '../../reading/use-reading-column';
import { SPACE } from '../../theme/tokens';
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
  const insets = useSafeAreaInsets();
  const { paddingLeft, paddingRight } = widenColumn(useReadingColumn(), insets);
  const room = { paddingTop: SPACE[3], paddingBottom: tabSpace + SPACE[6], paddingLeft, paddingRight };
  const frame = { marginTop: insets.top, marginLeft: -insets.left, marginRight: -insets.right };
  return (
    <View style={[{ flex: 1 }, frame]}>
      <ScrollView contentContainerStyle={room} showsVerticalScrollIndicator={false}>
        <HourHeadingView heading={heading} />
        {keepsPreviousVersion && <PreviousVersionRow />}
        {children}
      </ScrollView>
    </View>
  );
}
