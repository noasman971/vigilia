import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { TwoTongues } from '../../companion/prayer-words';
import type { BeadChain, RosaryBeadStep } from '../../companion/texts';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { drawBeads } from './companion-ring';
import { listLitBeads } from './companion-steps';
import { RingView } from './ring-view';
import type { RosaryLayout } from './rosary-layout';
import type { PrayerTongues } from './rosary-prayers';
import { StepHead, type StepHeadProps } from './step-head';

type BeadPageProps = {
  readonly chain: BeadChain;
  /** Rang du pas. */
  readonly rank: number;
  /** Grains entre la croix et la médaille. */
  readonly pendant: number;
  readonly step: RosaryBeadStep;
  /** La prière du pas ; `null` : l'app n'en a pas le texte. */
  readonly prayer: PrayerTongues | null;
  readonly layout: RosaryLayout;
  readonly onAct: StepHeadProps['onAct'];
  /** Sous la prière : la méditation de la dizaine, si l'app l'a. */
  readonly children?: ReactNode;
};

/** Un grain : le chapelet et son compte, le nom de la prière, son texte. Une seule prière, jamais deux. */
export function BeadPage(props: BeadPageProps) {
  const { chain, rank, pendant, step, prayer, layout, onAct, children } = props;
  const { showRosaryText } = useSettings().settings;
  const { isLandscape, ringHeight, columnWidth } = layout;
  return (
    <View style={[styles.page, isLandscape && styles.beside]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <RingView
          drawing={drawBeads(chain.beads, pendant, listLitBeads(chain.steps, rank))}
          count={step.count}
          height={ringHeight}
        />
      </View>
      <View style={{ width: columnWidth }}>
        <StepHead step={step} readLabel={prayer === null ? undefined : 'Lire la prière'} onAct={onAct} />
        {showRosaryText && prayer !== null && (
          <View style={styles.prayer}>
            <TwoTongues {...prayer} />
          </View>
        )}
        {showRosaryText && children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', gap: SPACE[3], paddingBottom: SPACE[8] },
  beside: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: SPACE[5] },
  prayer: { paddingTop: SPACE[4] },
});
