import { StyleSheet } from 'react-native';
import { Engraving } from '../../gravures/engraving';
import type { GravureName } from '../../gravures/gravure-names';
import type { FramePoint } from '../../gravures/place-in-frame';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { RADIUS, SPACE } from '../../theme/tokens';
import { useDayGround } from '../../theme/use-ground';
import type { EngravingBlock } from './mass-engravings';

const RATIO = 3 / 2;
/** Sur une tablette ou un téléphone couché, une gravure ne remplit pas l'écran. */
const LARGEST_WIDTH = 480;

/** Cadres à part : une gravure plus large que les autres, ou dont le sujet n'est pas au milieu. */
const FRAMES: Partial<
  Readonly<Record<GravureName, { readonly ratio?: number; readonly focus?: FramePoint }>>
> = {
  calice: { focus: [50, 30] },
  'f-michel': { ratio: 1.95 },
  'f-dieu': { ratio: 1.53 },
  'f-toussaint': { ratio: 1.53 },
};

/** Gravure posée dans le texte de la messe, à l'encre du jour. */
export function MassEngraving({ block }: { readonly block: EngravingBlock }) {
  const { gravure, color, spaceBefore } = block;
  const { size, width } = usePrayerMetrics();
  const { ink } = useDayGround(color);
  const { ratio = RATIO, focus } = FRAMES[gravure] ?? {};
  const place = { marginTop: spaceBefore * size, width: Math.min(width, LARGEST_WIDTH) };
  return <Engraving name={gravure} ink={ink} ratio={ratio} focus={focus} style={[styles.frame, place]} />;
}

const styles = StyleSheet.create({
  frame: { marginBottom: SPACE[4], borderRadius: RADIUS.medium },
});
