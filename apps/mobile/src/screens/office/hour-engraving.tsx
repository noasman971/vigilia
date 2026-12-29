import { StyleSheet } from 'react-native';
import { Engraving } from '../../gravures/engraving';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { RADIUS, SPACE } from '../../theme/tokens';
import { useDayGround } from '../../theme/use-ground';
import type { EngravingBlock } from './hour-engravings';

const RATIO = 3 / 2;
/** Sur une tablette ou un téléphone couché, une gravure ne remplit pas l'écran. */
const LARGEST_WIDTH = 480;

/** Gravure posée dans le texte d'une heure, à l'encre du jour. */
export function HourEngraving({ block: { name, focus, color } }: { readonly block: EngravingBlock }) {
  const { width } = usePrayerMetrics();
  const { ink } = useDayGround(color);
  const frame = { width: Math.min(width, LARGEST_WIDTH) };
  return <Engraving name={name} ink={ink} ratio={RATIO} focus={focus} style={[styles.frame, frame]} />;
}

const styles = StyleSheet.create({
  frame: { marginTop: SPACE[2], marginBottom: SPACE[4], borderRadius: RADIUS.medium },
});
