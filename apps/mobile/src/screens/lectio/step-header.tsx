import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useGoBack } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { LECTIO_STEPS } from './lectio-words';

type StepHeaderProps = {
  /** De 0 à 3 : lire, méditer, prier, contempler. */
  readonly step: number;
  readonly onStep: (step: number) => void;
};

/** Place prise par la flèche et les marges, et largeur moyenne d'une lettre grasse, en part du corps. */
const AROUND_NAMES = 92;
const LETTER_EM = 0.62;
const LETTERS = LECTIO_STEPS.join('').length;

/** Les quatre temps en haut de la page : ceux qui sont passés ont leur trait rouge. */
export function StepHeader({ step, onStep }: StepHeaderProps) {
  const { colors, shape } = useAppTheme();
  const goBack = useGoBack();
  // En grand texte, chaque temps prend la largeur de son nom, et le corps s'arrête où « Contempler » se couperait.
  const { fontSize } = resolveTypeSize('tab', shape.fontScale, shape.width);
  const widest = (shape.width - AROUND_NAMES) / (LETTERS * LETTER_EM);
  return (
    <View style={styles.header}>
      <RoundButton icon="arrowLeft" label="Retour" onPress={goBack} />
      {LECTIO_STEPS.map((name, index) => (
        <Touchable
          key={name}
          accessibilityLabel={name}
          accessibilityState={{ selected: index === step }}
          onPress={() => onStep(index)}
          style={[styles.step, shape.isNarrow && styles.asWideAsItsName]}
        >
          <AppText
            type="tab"
            family={index === step ? FONT.titleBold : FONT.touch}
            tone={index <= step ? 'ink' : 'inkSoft'}
            style={[styles.name, { fontSize: Math.min(fontSize, widest) }]}
          >
            {name}
          </AppText>
          <View style={[styles.line, { backgroundColor: index <= step ? colors.rubric : colors.hairline }]} />
        </Touchable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[1],
    paddingLeft: SPACE[2],
    paddingRight: SPACE[4],
    paddingVertical: SPACE[2],
  },
  step: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: SPACE[1] },
  asWideAsItsName: { flexBasis: 'auto' },
  name: { textAlign: 'center' },
  line: { height: 4, borderRadius: RADIUS.round },
});
