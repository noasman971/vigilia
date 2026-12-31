import { StyleSheet, View } from 'react-native';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Icon, type IconName } from '../../ui/icon';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { HIGHLIGHT_COLORS, type HighlightColor } from './bible-notes';
import { describeHighlight, HIGHLIGHT_NAMES } from './highlight-paint';

const SWATCH_SIZE = 36;
const RING_SIZE = 46;

type VerseActionsProps = {
  /** « Psaume 109, 1-2 ». */
  readonly reference: string;
  /** Couleur que tous les versets choisis ont déjà. */
  readonly color: HighlightColor | null;
  readonly onPaint: (color: HighlightColor) => void;
  readonly onNote: () => void;
  readonly onCopy: () => void;
  readonly onShare: () => void;
  /** Sans lui, pas de commentaire dans cette app. */
  readonly onComment?: () => void;
  readonly onClose: () => void;
  /** Vrai : l'écran a sa propre barre d'onglets sous le panneau. */
  readonly hasTabsBelow?: boolean;
};

/** Panneau des versets choisis, posé sur la barre d'onglets et de la même couleur : surligner, noter, copier, partager. */
export function VerseActions(props: VerseActionsProps) {
  const {
    reference,
    color,
    onPaint,
    onNote,
    onCopy,
    onShare,
    onComment,
    onClose,
    hasTabsBelow = false,
  } = props;
  const { colors } = useAppTheme();
  const { tabSpace } = useBottomSpace();
  return (
    <View style={[styles.panel, { backgroundColor: colors.rim, paddingBottom: hasTabsBelow ? 0 : tabSpace }]}>
      <View style={styles.head}>
        <AppText
          type="label"
          accessibilityLiveRegion="polite"
          style={[styles.reference, { color: colors.onRim }]}
        >
          {reference}
        </AppText>
        <RoundButton icon="close" label="Ne plus choisir" color={colors.onRim} onPress={onClose} />
      </View>
      <View style={styles.swatches}>
        {HIGHLIGHT_COLORS.map((choice) => (
          <Swatch key={choice} color={choice} isChosen={choice === color} onPress={() => onPaint(choice)} />
        ))}
      </View>
      <View style={styles.actions}>
        <Action icon="pen" label="Note" onPress={onNote} />
        <Action icon="copy" label="Copier" onPress={onCopy} />
        <Action icon="share" label="Partager" onPress={onShare} />
        {onComment !== undefined && <Action icon="note" label="Commentaire" onPress={onComment} />}
      </View>
    </View>
  );
}

type SwatchProps = {
  readonly color: HighlightColor;
  readonly isChosen: boolean;
  readonly onPress: () => void;
};

function Swatch({ color, isChosen, onPress }: SwatchProps) {
  const { name, colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={`Surligner en ${HIGHLIGHT_NAMES[color]}`}
      accessibilityState={{ selected: isChosen }}
      onPress={onPress}
      style={styles.target}
    >
      <View style={[styles.ring, { borderColor: isChosen ? colors.onRim : colors.rim }]}>
        <View style={[styles.swatch, { backgroundColor: describeHighlight(color, name) }]} />
      </View>
    </Touchable>
  );
}

type ActionProps = { readonly icon: IconName; readonly label: string; readonly onPress: () => void };

function Action({ icon, label, onPress }: ActionProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable accessibilityLabel={label} onPress={onPress} style={styles.action}>
      <Icon name={icon} color={colors.onRim} />
      <AppText type="tab" style={{ color: colors.onRim }}>
        {label}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingTop: SPACE[2],
    borderTopLeftRadius: RADIUS.large,
    borderTopRightRadius: RADIUS.large,
  },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: SPACE[4], paddingRight: SPACE[1] },
  reference: { flexGrow: 1, flexShrink: 1 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[1], paddingHorizontal: SPACE[3] },
  target: { alignItems: 'center', borderRadius: RADIUS.round },
  ring: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: STROKE.medium,
    borderRadius: RADIUS.round,
  },
  swatch: { width: SWATCH_SIZE, height: SWATCH_SIZE, borderRadius: RADIUS.round },
  actions: { flexDirection: 'row', paddingVertical: SPACE[2] },
  action: { flex: 1, alignItems: 'center', gap: SPACE[1], paddingVertical: SPACE[1] },
});
