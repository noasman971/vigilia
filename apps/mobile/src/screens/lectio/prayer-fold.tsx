import { StyleSheet, View } from 'react-native';
import { TwoTongues } from '../../companion/prayer-words';
import { findPrayer } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import { SPACE } from '../../theme/tokens';
import { Fold } from '../../ui/fold';

/** Prière à déplier, dans une carte ; rien si l'app ne l'a pas. */
export function PrayerFold({ id }: { readonly id: string }) {
  const prayer = findPrayer(useDevotions(), id);
  if (prayer === null) return null;
  return (
    <Fold title={prayer.title}>
      <View style={styles.folded}>
        <TwoTongues latin={prayer.latin} french={prayer.french} />
      </View>
    </Fold>
  );
}

const styles = StyleSheet.create({ folded: { paddingBottom: SPACE[4] } });
