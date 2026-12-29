import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useExamination } from '../../companion/use-texts';
import { usePhoneHour } from '../../liturgy/use-today';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Icon, type IconName } from '../../ui/icon';
import { PAGE_MARGIN } from '../../ui/page';
import { Touchable } from '../../ui/touchable';
import { ANGELUS_ADDRESS, hasReginaTile } from './day-moment';
import { useHourLink } from './hour-link';
import { useAngelus } from './use-angelus';

/**
 * Quatre tuiles : la messe, le chapelet, l'heure du moment, l'examen ou les prières ; au temps pascal, le *Regina cæli*. Deux
 * par rangée si le texte est grand.
 */
export function QuickTiles({ date }: { readonly date: string }) {
  const router = useRouter();
  const { name, isNow, address } = useHourLink();
  const hasExamination = useExamination() !== null;
  const hasRegina = hasReginaTile(useAngelus(), usePhoneHour());
  return (
    <View style={styles.tiles}>
      <Tile
        icon="mass"
        label="Messe"
        onPress={() => router.navigate({ pathname: '/messe', params: { date } })}
      />
      <Tile icon="prayers" label="Chapelet" onPress={() => router.navigate('/chapelet')} />
      <Tile
        icon="office"
        label={name}
        spoken={isNow ? `${name}, maintenant` : name}
        onPress={() => router.navigate(address)}
      />
      {hasRegina ? (
        <Tile icon="bell" label="Regina cæli" onPress={() => router.navigate(ANGELUS_ADDRESS)} />
      ) : hasExamination ? (
        <Tile icon="list" label="Examen" onPress={() => router.navigate('/examen')} />
      ) : (
        <Tile icon="heart" label="Prières" onPress={() => router.navigate('/prieres')} />
      )}
    </View>
  );
}

type TileProps = {
  readonly icon: IconName;
  readonly label: string;
  readonly spoken?: string;
  readonly onPress: () => void;
};

function Tile({ icon, label, spoken = label, onPress }: TileProps) {
  const { colors, shape } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={spoken}
      onPress={onPress}
      style={[styles.tile, shape.isNarrow && styles.half, { backgroundColor: colors.block }]}
    >
      <Icon name={icon} />
      <AppText type="tab" style={styles.label}>
        {label}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2], padding: PAGE_MARGIN },
  tile: {
    flexBasis: 0,
    flexGrow: 1,
    alignItems: 'center',
    gap: SPACE[2],
    paddingVertical: SPACE[3],
    borderRadius: RADIUS.card,
  },
  half: { flexBasis: '45%' },
  label: { textAlign: 'center' },
});
