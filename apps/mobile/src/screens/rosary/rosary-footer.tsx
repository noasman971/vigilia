import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { Fade } from '../../ui/fade';
import { PAGE_MARGIN } from '../../ui/page';
import { PillButton } from '../../ui/pills';

type RosaryFooterProps = {
  /** « Suivant », « Commencer la dizaine » ou « Terminer ». */
  readonly nextLabel: string;
  /** Vrai : l'action principale est plus large que « Précédent ». */
  readonly isNextWide: boolean;
  readonly hasPrevious: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
};

/** « Précédent » et « Suivant », en miroir de la main gauche ; l'un sous l'autre si un mot serait coupé. */
export function RosaryFooter(props: RosaryFooterProps) {
  const { nextLabel, isNextWide, hasPrevious, onPrevious, onNext } = props;
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  const { bottom } = useSafeAreaInsets();
  const row = settings.hand === 'left' ? styles.mirrored : styles.row;
  const isStacked = shape.isNarrow;
  return (
    <View style={[styles.footer, isStacked ? styles.stacked : row, { paddingBottom: bottom + SPACE[3] }]}>
      <PillButton
        label="Précédent"
        isDisabled={!hasPrevious}
        onPress={onPrevious}
        style={!isStacked && styles.share}
      />
      <PillButton
        label={nextLabel}
        isMain
        onPress={onNext}
        style={!isStacked && (isNextWide ? styles.wideShare : styles.share)}
      />
    </View>
  );
}

/** Le texte se fond dans la page avant les boutons. */
export function FooterFade() {
  const { colors } = useAppTheme();
  return (
    <View pointerEvents="none" style={styles.fade}>
      <Fade color={colors.background} />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { gap: SPACE[2], paddingHorizontal: PAGE_MARGIN, paddingTop: SPACE[1] },
  row: { flexDirection: 'row' },
  mirrored: { flexDirection: 'row-reverse' },
  stacked: { flexDirection: 'column' },
  share: { flex: 1 },
  wideShare: { flex: 1.5 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: SPACE[6] },
});
