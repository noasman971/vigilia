/** Posés sur la carte, au-dessus du panneau : agrandir, revenir à sa position, l'échelle et la mention du fond. */
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { writeDistance } from '../../churches/church-geometry';
import { chooseScaleBar } from '../../churches/map-names';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { MAP_SHADOW, RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Icon, type IconName } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';

type MapToolsProps = {
  /** Demi-largeur de la carte, en km. */
  readonly reach: number;
  readonly width: number;
  /** Hauteur que couvre le panneau, en ce moment. */
  readonly lift: SharedValue<number>;
  /** Faux : trop peu de carte entre le champ et le panneau pour « + » et « − ». */
  readonly hasZoom: boolean;
  readonly onCloser: () => void;
  readonly onWider: () => void;
  readonly onLocate: () => void;
  readonly onOpenSources: () => void;
};

/** Trois boutons ronds, leurs blancs, et la marge du panneau : la place qu'il leur faut. */
export const TOOLS_HEIGHT = 3 * TARGET.normal + 4 * SPACE[2];
/** Un seul bouton et la mention, au texte normal. Moins de carte que cela : rien ne s'y pose. */
export const LEAST_HEIGHT = TARGET.normal + 2 * SPACE[2];

export function MapTools(props: MapToolsProps) {
  const { reach, width, lift, hasZoom, onCloser, onWider, onLocate, onOpenSources } = props;
  const { settings } = useSettings();
  const above = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.get() }] }));
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.line, settings.hand === 'left' && styles.leftHand, above]}
    >
      <MapLegend {...{ reach, width, onOpenSources }} />
      <View style={styles.buttons}>
        {hasZoom && (
          <>
            <MapButton icon="plus" label="Agrandir la carte" onPress={onCloser} />
            <MapButton icon="minus" label="Voir plus large" onPress={onWider} />
          </>
        )}
        <MapButton icon="target" label="Autour de moi" onPress={onLocate} />
      </View>
    </Animated.View>
  );
}

type MapButtonProps = { readonly icon: IconName; readonly label: string; readonly onPress: () => void };

function MapButton({ icon, label, onPress }: MapButtonProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.button, { backgroundColor: colors.background }]}
    >
      <Icon name={icon} />
    </Touchable>
  );
}

/** Papier sous les mots de la carte, à 80 %. */
const PAPER_ALPHA = 'cc';

type MapLegendProps = Pick<MapToolsProps, 'reach' | 'width' | 'onOpenSources'>;

/** Échelle, et mention d'OpenStreetMap, qui ouvre les autres sources. */
function MapLegend({ reach, width, onOpenSources }: MapLegendProps) {
  const { colors } = useAppTheme();
  const { distance, length } = chooseScaleBar(reach, width);
  const paper = { backgroundColor: colors.background + PAPER_ALPHA };
  return (
    <Touchable
      accessibilityLabel="© OpenStreetMap. Sources de la carte et des horaires"
      onPress={onOpenSources}
      style={styles.legend}
    >
      <View style={[styles.mention, paper]}>
        <View style={styles.scale}>
          <AppText type="tab">{writeDistance(distance).replace(',0', '')}</AppText>
          <View style={[styles.bar, { width: length, borderColor: colors.ink }]} />
        </View>
        <AppText type="tab" tone="inkSoft">
          © OpenStreetMap · Sources
        </AppText>
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  leftHand: { flexDirection: 'row-reverse' },
  // Les mots restent contre le panneau ; la touche monte au-dessus d'eux.
  legend: { flexShrink: 1, justifyContent: 'flex-end', alignItems: 'flex-start', minHeight: TARGET.minimum },
  scale: { gap: 2, paddingBottom: SPACE[1] },
  bar: { height: SPACE[1], borderWidth: STROKE.contour, borderTopWidth: 0 },
  mention: { paddingHorizontal: SPACE[2], paddingVertical: SPACE[1], borderTopRightRadius: RADIUS.small },
  buttons: { gap: SPACE[2], padding: SPACE[2], paddingRight: SPACE[3] },
  button: {
    width: TARGET.normal,
    height: TARGET.normal,
    alignItems: 'center',
    borderRadius: RADIUS.round,
    boxShadow: MAP_SHADOW.button,
  },
});
