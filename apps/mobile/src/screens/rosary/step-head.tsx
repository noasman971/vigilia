import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import type { RosaryBeadStep } from '../../companion/texts';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { speakBeadStep, writeFruit } from './companion-steps';

const ACTIONS = [
  { name: 'activate', label: 'Grain suivant' },
  { name: 'previous', label: 'Grain précédent' },
] as const;

export type StepHeadProps = {
  readonly step: RosaryBeadStep;
  /** Fruit du mystère, à sa page. */
  readonly fruit?: string;
  /** « Lire la prière » : lit ce que la page montre, sans quitter le nom du pas. Absent : rien à lire. */
  readonly readLabel?: string | undefined;
  readonly onAct: (event: AccessibilityActionEvent) => void;
};

/** Nom du pas, et sa place. Le lecteur d'écran y avance d'un grain à l'autre. */
export function StepHead({ step, fruit = '', readLabel, onAct }: StepHeadProps) {
  const { title, place } = step;
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={speakBeadStep(step, fruit)}
      accessibilityActions={
        readLabel === undefined ? ACTIONS : [...ACTIONS, { name: 'read', label: readLabel }]
      }
      onAccessibilityAction={onAct}
      style={styles.head}
    >
      <AppText type="part" style={styles.centered}>
        {title}
      </AppText>
      {place !== '' && (
        <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
          {place}
        </AppText>
      )}
      {fruit !== '' && (
        <AppText type="ui" style={[styles.centered, styles.fruit]}>
          {writeFruit(fruit)}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingTop: SPACE[1] },
  centered: { textAlign: 'center' },
  fruit: { paddingTop: SPACE[1] },
});
