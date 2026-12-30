import { StyleSheet, View } from 'react-native';
import { setSilence } from '../../companion/diary';
import { changeDiary } from '../../companion/use-diary';
import { Engraving } from '../../gravures/engraving';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PAGE_MARGIN } from '../../ui/page';
import { Segments } from '../../ui/segments';
import { writeMinutes } from './lectio-words';
import type { useSilence } from './use-silence';

const SILENCES = [3, 5, 10].map((value) => ({ value, label: `${value} minutes` }));
/** Corps du temps qui reste, et la hauteur de sa ligne en part du corps : à toute taille, aucun chiffre n'est rogné. */
const TIME = { size: 46, line: 1.1 } as const;
/** Une seule flamme dans le noir, quel que soit le thème. */
const COLORS = { ground: '#14100b', ink: '#f4e6c8', soft: '#d3bf97' } as const;

type VigilProps = {
  readonly silence: ReturnType<typeof useSilence>;
  /** Minutes choisies. */
  readonly minutes: number;
};

/** Le silence : un cierge, le temps qui reste, et combien de minutes. */
export function Vigil({ silence, minutes }: VigilProps) {
  const { name: theme, shape } = useAppTheme();
  const time = TIME.size * shape.fontScale;
  const words = silence.isOver
    ? 'Deo gratias.'
    : silence.isRunning
      ? 'Restez en silence'
      : 'Ne cherchez plus rien. Dieu est là.';
  return (
    <>
      <View style={[styles.vigil, theme === 'church' && styles.withoutCandle]}>
        <Engraving name="cierge" ink={COLORS.soft} ratio={1.28} focus={[50, 30]} />
        <AppText
          type="count"
          family={FONT.display}
          numerals="lining"
          style={[styles.centered, { color: COLORS.ink, fontSize: time, lineHeight: time * TIME.line }]}
        >
          {writeMinutes(silence.seconds)}
        </AppText>
        <AppText type="small" family={FONT.text} style={[styles.centered, { color: COLORS.soft }]}>
          {words}
        </AppText>
      </View>
      <View style={styles.silences}>
        <Segments
          label="Silence"
          choices={SILENCES}
          value={minutes}
          onChange={(next) => {
            silence.stop();
            changeDiary((diary) => setSilence(diary, next));
          }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  vigil: {
    gap: SPACE[1],
    marginHorizontal: PAGE_MARGIN,
    marginTop: SPACE[2],
    paddingBottom: SPACE[5],
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: COLORS.ground,
  },
  /** Le thème « Église » n'a pas de gravure : la minuterie ne touche pas le bord. */
  withoutCandle: { paddingTop: SPACE[5] },
  centered: { textAlign: 'center' },
  silences: { paddingHorizontal: PAGE_MARGIN, paddingTop: SPACE[4] },
});
